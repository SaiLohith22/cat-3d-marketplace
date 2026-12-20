// Where uploaded design images and design files are kept.
//
// With CLOUDINARY_URL set (cloudinary://<api_key>:<api_secret>@<cloud_name>),
// uploads go to Cloudinary, so they survive restarts and redeploys on hosts
// with a temporary disk (e.g. Render's free plan):
//   - images are public and stored on the design as full https URLs;
//   - design files are stored as "authenticated" (private) raw files, recorded
//     as "cloudinary:<public_id>", and only ever streamed to buyers through the
//     protected download route.
// Without it, everything stays on the local disk as before. Records of either
// kind keep working, so local demo assets and cloud uploads can live side by side.
const fs = require("fs");
const path = require("path");
const { Readable } = require("stream");

const ROOT = path.join(__dirname, "..");
// Public: design images, served at /uploads/images
const IMAGE_DIR = path.join(ROOT, "uploads", "images");
// Private: files buyers download after purchase, never served statically
const FILE_DIR = path.join(ROOT, "storage", "design-files");
fs.mkdirSync(IMAGE_DIR, { recursive: true });
fs.mkdirSync(FILE_DIR, { recursive: true });

const LOCAL_IMAGE_PREFIX = "/uploads/images/";
const CLOUD_FILE_PREFIX = "cloudinary:";
const FOLDER = (process.env.CLOUDINARY_FOLDER || "cat3d").replace(/^\/+|\/+$/g, "");

let client;
const cloud = () => {
  if (!process.env.CLOUDINARY_URL) return null;
  if (!client) {
    client = require("cloudinary").v2;
    client.config({ secure: true }); // picks up CLOUDINARY_URL
  }
  return client;
};
const usingCloud = () => Boolean(cloud());

const unlinkQuietly = (p) => fs.promises.unlink(p).catch(() => {});

// Cloudinary errors carry an http_code; anything the uploader rejects is the
// request's fault (too big, bad file), anything else is ours.
const cloudError = (error, what) => {
  const e = new Error(`Could not store ${what}: ${error.message || "storage error"}`);
  e.statusCode = error.http_code && error.http_code < 500 ? 400 : 502;
  return e;
};

// Moves the files multer just wrote to disk into cloud storage, if it is on.
// Sets f.ref on every uploaded file: the value to save on the design.
async function storeUploads(req) {
  const images = (req.files && req.files.images) || [];
  const files = (req.files && req.files.files) || [];
  const c = cloud();
  if (!c) {
    images.forEach((f) => (f.ref = LOCAL_IMAGE_PREFIX + f.filename));
    files.forEach((f) => (f.ref = f.filename));
    return;
  }
  try {
    for (const f of images) {
      const r = await c.uploader
        .upload(f.path, {
          resource_type: "image",
          folder: `${FOLDER}/images`,
          public_id: path.parse(f.filename).name,
          overwrite: false,
        })
        .catch((e) => Promise.reject(cloudError(e, `image ${f.originalname}`)));
      f.ref = r.secure_url;
    }
    for (const f of files) {
      const r = await c.uploader
        .upload(f.path, {
          resource_type: "raw",
          type: "authenticated",
          folder: `${FOLDER}/files`,
          public_id: f.filename, // raw files keep their extension in the id
          overwrite: false,
        })
        .catch((e) => Promise.reject(cloudError(e, `file ${f.originalname}`)));
      f.ref = CLOUD_FILE_PREFIX + r.public_id;
    }
  } catch (error) {
    await discardUploads(req);
    throw error;
  } finally {
    await Promise.all([...images, ...files].map((f) => unlinkQuietly(f.path)));
  }
}

// Public id of an image URL we uploaded, e.g.
// https://res.cloudinary.com/x/image/upload/v1/cat3d/images/abc.jpg -> cat3d/images/abc
const cloudImageId = (url) => {
  const m = /^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/(?:v\d+\/)?(.+)\.[a-z0-9]+$/i.exec(url);
  return m && m[1].startsWith(`${FOLDER}/`) ? m[1] : null;
};

const destroy = (publicId, opts) =>
  cloud()
    .uploader.destroy(publicId, { ...opts, invalidate: true })
    .catch((e) => console.error(`Could not delete ${publicId}:`, e.message));

// Deletes stored images, given the values saved on a design. Fire and forget.
function removeImages(refs) {
  for (const ref of refs) {
    if (ref.startsWith(LOCAL_IMAGE_PREFIX)) unlinkQuietly(path.join(IMAGE_DIR, path.basename(ref)));
    else if (cloud() && cloudImageId(ref)) destroy(cloudImageId(ref), { resource_type: "image" });
  }
}

// Deletes stored design files, given their storedAs values. Fire and forget.
function removeFiles(refs) {
  for (const ref of refs) {
    if (ref.startsWith(CLOUD_FILE_PREFIX)) {
      if (cloud()) destroy(ref.slice(CLOUD_FILE_PREFIX.length), { resource_type: "raw", type: "authenticated" });
    } else unlinkQuietly(path.join(FILE_DIR, path.basename(ref)));
  }
}

// Deletes whatever this request uploaded (local copies and cloud copies)
async function discardUploads(req) {
  const images = (req.files && req.files.images) || [];
  const files = (req.files && req.files.files) || [];
  await Promise.all([...images, ...files].map((f) => f.path && unlinkQuietly(f.path)));
  removeImages(images.filter((f) => f.ref && !f.ref.startsWith(LOCAL_IMAGE_PREFIX)).map((f) => f.ref));
  removeFiles(files.filter((f) => f.ref && f.ref.startsWith(CLOUD_FILE_PREFIX)).map((f) => f.ref));
}

// Sends a design file to the client as a download named downloadName
async function sendDesignFile(res, storedAs, downloadName) {
  if (!storedAs.startsWith(CLOUD_FILE_PREFIX)) {
    return res.download(path.join(FILE_DIR, path.basename(storedAs)), downloadName);
  }
  const c = cloud();
  if (!c) {
    res.status(503);
    throw new Error("File storage is not configured on this server");
  }
  // A signed URL for the private file. It is fetched here and never shown to
  // the client, so only people who pass the buyer check get the bytes.
  const url = c.url(storedAs.slice(CLOUD_FILE_PREFIX.length), {
    resource_type: "raw",
    type: "authenticated",
    sign_url: true,
    secure: true,
  });
  const upstream = await fetch(url);
  if (!upstream.ok || !upstream.body) {
    res.status(upstream.status === 404 ? 404 : 502);
    throw new Error(upstream.status === 404 ? "File not found" : "Could not fetch the file from storage");
  }
  res.attachment(downloadName);
  res.type("application/octet-stream");
  const length = upstream.headers.get("content-length");
  if (length) res.set("Content-Length", length);
  await new Promise((resolve, reject) => {
    Readable.fromWeb(upstream.body).on("error", reject).pipe(res).on("finish", resolve).on("error", reject);
  });
}

module.exports = {
  IMAGE_DIR,
  FILE_DIR,
  usingCloud,
  storeUploads,
  removeImages,
  removeFiles,
  discardUploads,
  sendDesignFile,
};
