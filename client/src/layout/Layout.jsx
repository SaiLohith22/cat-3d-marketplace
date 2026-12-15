import { Box, Flex } from "@chakra-ui/react";
import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";
import Footer from "./Footer";
import NotificationListener from "../messaging/NotificationListener";

export default function Layout({ fullHeight = false }) {
  return (
    <Flex direction="column" minH="100vh" bg="ink.50">
      <NotificationListener />
      <Navbar />
      <Box as="main" flex="1" minH={0}>
        <Outlet />
      </Box>
      {!fullHeight && <Footer />}
    </Flex>
  );
}
