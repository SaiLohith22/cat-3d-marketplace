# CAT 3D Marketplace

A full-stack prototype of the **Caterpillar 3D Printable Structures Marketplace**: one platform where architects sell printable building designs, builders and customers buy and customise them, and printing contractors, concrete suppliers and equipment dealers connect with the projects that need them.

Built on the **MERN stack** (MongoDB, Express, React, Node.js), as the marketplace's functional specification requires. Its **messaging** is the component our Bradley University team built for the program ([cat-messaging](https://github.com/manoharhunt25/cat-messaging)), integrated here so buyers can talk to architects about a specific design.

**Live demo: [cat-3d-marketplace-sage.vercel.app](https://cat-3d-marketplace-sage.vercel.app)**. Register an account to try it. The server runs on a free plan and sleeps when idle, so the first load can take about a minute.

> **Student prototype, not an official Caterpillar product.** Checkout is a demo: no payment is taken.

![Home page](docs/screenshots/home.jpg)

| Design library | Design detail | On a phone |
|---|---|---|
| ![Design library with filters](docs/screenshots/design-library.jpg) | ![Design detail with specs and files](docs/screenshots/design-detail.jpg) | <img src="docs/screenshots/design-detail-phone.jpg" alt="Design detail on a phone" width="200"> |

| Architect dashboard | Messaging with a design attached |
|---|---|
| ![Architect dashboard with sales and royalties](docs/screenshots/architect-dashboard.jpg) | ![Chat between a customer and an architect](docs/screenshots/messaging.jpg) |

## Features

| For | What they can do |
|---|---|
| **Everyone** | Browse the design library with filters (type, price, bedrooms, search), view design details and specs, and browse the builders & suppliers directory |
| **Customers & builders** | Add designs to a cart, add customisation notes, check out (demo), download the G-code and blueprints they bought, and message architects and providers |
| **Architects** | Publish designs with images and private files, edit or unpublish them, and track sales and their 70% royalties on a dashboard, including buyers' customisation requests |
| **Contractors, suppliers, dealers** | Appear in the directory with a company profile; receive messages from buyers |
| **Messaging** | Real-time one-to-one and group chat, a "Find people" search, unread counts in the navbar, and messages that carry a design card ("Ask the architect") |

## Repository layout

```
client/   React 18 + Vite + Chakra UI (Caterpillar theme)
  src/pages/        Home, Designs, DesignDetail, Cart, Orders, Dashboard, DesignForm, Providers, Messages, Auth, Profile
  src/messaging/    Chat components from the messaging module
  src/context/      App-wide state: user, cart, owned designs, chats
server/   Express + Mongoose + Socket.IO
  models/           User (with role), Design, Order, Chat, Message
  controllers/      users, designs, orders, chats, messages
  scripts/seed.js   Demo data: users, 9 designs with images and files, orders, a chat
```

## Quick start

You need **Node.js 18+** (tested on Node 26) and a **MongoDB** database. A free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) cluster works; add your IP under **Network Access**.

**1. Server** (terminal 1)

```bash
cd server
npm install
cp config/.enviro.example config/.enviro   # fill in MONGO_URI and JWT_SECRET
npm run seed                                # optional: WIPES the database, then adds demo data
npm start                                   # http://localhost:4000
```

`npm run seed` writes the demo accounts and their shared password to `server/seed-accounts.local.txt` (git-ignored). **Point `MONGO_URI` at a database used only for this app** before seeding.

**2. Client** (terminal 2)

```bash
cd client
npm install
npm run dev        # http://localhost:3000
```

The client calls `http://localhost:4000` by default; set `VITE_API_URL` in `client/.env` to change it. The server only accepts browser requests from `CLIENT_ORIGIN` (default `http://localhost:3000`).

## Configuration

| Where | Variable | Default | Purpose |
|---|---|---|---|
| `server/config/.enviro` | `MONGO_URI` | – | MongoDB connection string; the path after `.net/` is the database name |
| | `JWT_SECRET` | – | Signs login tokens |
| | `PORT` | `4000` | API port |
| | `CLIENT_ORIGIN` | `http://localhost:3000` | The web client's address(es), comma-separated, for CORS and Socket.IO |
| | `CLOUDINARY_URL` | – (local disk) | Optional. `cloudinary://<api_key>:<api_secret>@<cloud_name>`: stores uploaded images and design files on Cloudinary instead of the server's disk |
| | `CLOUDINARY_FOLDER` | `cat3d` | Folder for those uploads in Cloudinary |
| `client/.env` | `VITE_API_URL` | `http://localhost:4000` | The API's address |

## Deploying

The website and the server are hosted separately, because the server needs an always-on process (Socket.IO), which serverless hosts don't offer.

| Part | Host | Config |
|---|---|---|
| Website (`client/`) | **Vercel**: Root Directory `client`, env `VITE_API_URL` = the server's URL | [`client/vercel.json`](client/vercel.json) sends every path to the app, so links like `/designs/123` open directly |
| Server (`server/`) | **Render**: New + → Blueprint → this repo, then fill in `MONGO_URI`, `CLIENT_ORIGIN` (the Vercel URL) and `CLOUDINARY_URL` | [`render.yaml`](render.yaml) |
| Uploads | **Cloudinary** (free plan) | Images are public; design files are stored privately and only streamed to buyers through the server |
| Database | **MongoDB Atlas** | Render has no fixed outgoing IP, so Atlas Network Access must allow `0.0.0.0/0`. Give the app a database user limited to its own database (`readWrite` on it only). |

On Render's free plan the server sleeps after 15 minutes without traffic, so the first request after that takes about a minute. Its disk is also wiped on every restart, which is why uploads go to Cloudinary. The demo designs' images and files are rewritten on every start (`node scripts/seed.js --assets-only`). Without `CLOUDINARY_URL` the server keeps uploads on its own disk, which is fine locally but loses them on a free Render restart. The server's startup log says which one it uses (`uploads: Cloudinary` or `uploads: local disk`). With Cloudinary's free plan, each file can be up to 10 MB.

## API overview

All routes are under `/api`. 🔒 = needs `Authorization: Bearer <token>`.

| Area | Routes |
|---|---|
| Users | `POST /user` register (with `role`), `POST /user/login`, 🔒 `GET/PUT /user/me`, 🔒 `GET /user?search=`, `GET /user/providers?role=&search=` |
| Designs | `GET /designs?search&category&minPrice&maxPrice&bedrooms&architect&sort`, `GET /designs/:id`, 🔒 architect: `GET /designs/mine`, `POST /designs`, `PUT /designs/:id`, `DELETE /designs/:id` (multipart: `images`, `files`, `fileKinds`), 🔒 `GET /designs/:id/files/:fileId` (owner or buyer) |
| Orders | 🔒 `POST /orders` `{ items: [{ designId, customization }] }`, 🔒 `GET /orders/mine`, 🔒 `GET /orders/owned`, 🔒 architect: `GET /orders/sales` |
| Messaging | 🔒 `/chat` and `/message` routes plus Socket.IO events, as documented in [cat-messaging](https://github.com/manoharhunt25/cat-messaging/blob/main/server/README.md). Messages accept an optional `designId`. |

## Security notes

- Prices are always read from the database at checkout, never from the client.
- Design files are never public: they live outside the public folder, or as private Cloudinary files, and are only served by the server to the design's architect or to buyers.
- Uploaded images are limited to JPG, PNG and WebP and served with headers that stop them running scripts.
- Only architects can publish designs, and only their owner can change them. Sold designs are unpublished rather than deleted, so buyers keep their files.
- Messaging keeps the access rules of the original component: members-only chats, admin-only group changes, and authenticated sockets.

## Testing

```bash
cd client
npm test
```

The tests cover routing, the role-protected pages, empty states and the message helpers. The server has no automated test suite yet. During development, its API was checked with a 48-step script (browsing, filters, permissions, uploads, checkout and downloads) and the site was tested by hand in a browser at desktop and phone sizes.

## Context

Built for the Caterpillar-sponsored software program with **Georgia Tech** (Denning Technology & Management Program) and **Bradley University** (CS 390 and CS 493/593), Spring 2024. The marketplace builds on Caterpillar patents **US 9,959,370** (network portal for 3D printable structures) and **US 10,672,045** (processing orders for structural designs).

"CAT", "Caterpillar", the Caterpillar logos and "Caterpillar Yellow" trade dress are trademarks of Caterpillar Inc. They appear here only for the branding of this project.
