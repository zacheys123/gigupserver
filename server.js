const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { initSocket } = require("./socket/socket"); // Import the Socket.io module

const PORT = process.env.PORT || 8080;
const cors = require("cors");
// Setup Express and Socket.io
const app = express();
app.use(cors()); // Enable cross-origin resource sharing for your Next.js app
app.get("/", function (req, res) {
  res.send("Socket.io server is running! on ");
});

const server = http.createServer(app);
initSocket(server); // Initialize Socket.io

server.listen(PORT, () => {
  console.log("Socket.io server running on port ", PORT);
});
