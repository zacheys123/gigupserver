const { Server } = require("socket.io");

let io; // Declare io variable

const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: ["http://localhost:3000", "https://gigup1.vercel.app"],
      methods: ["GET", "POST"],
      allowedHeaders: ["my-custom-header"],
      credentials: true,
    },
  });
  let onlineUsers = [];
  // Handle Socket.io events
  io.on("connection", (socket) => {
    console.log("Client connected", socket.id);

    socket.on("addNewUsers", (userId) => {
      console.log(onlineUsers);
      !onlineUsers.some((user) => user.userId === userId) &&
        onlineUsers.push({ userId, socketId: socket.id });
      io.emit("getOnlineUsers", onlineUsers);
    });

    // send message
    // In your socket server (socket.js)
    socket.on("sendMessage", (message, online) => {
      console.log("Message received: ", message);

      // Emit message to sender (to show in UI immediately)
      io.to(socket.id).emit("messageSent", message);

      // Find the recipient
      const recipient = online.find((user) => user.userId === message.receiver);

      if (recipient) {
        io.to(recipient.socketId).emit("getMessage", message);
        console.log("Message delivered to", recipient.userId);
      } else {
        console.log("Recipient offline, consider storing in DB.");
      }
    });
    //
    // typing socket
    // In your socket.js file
    const typingUsers = new Map();

    socket.on("typing", ({ senderId, receiverId }) => {
      console.log(`✍️ Typing event from ${senderId} to ${receiverId}`);
      console.log("🌐 Current online users:", onlineUsers);

      const recipient = onlineUsers.find((user) => user.userId === receiverId);
      if (recipient) {
        console.log(`📤 Forwarding typing event to ${recipient.socketId}`);
        io.to(recipient.socketId).emit("userTyping", { senderId });
      } else {
        console.warn(`⚠️ Recipient ${receiverId} not found in online users`);
      }

      // Clear any existing timeout for this user
      const existingTimeout = typingUsers.get(senderId);
      if (existingTimeout) {
        console.log(`[Socket] Clearing existing timeout for ${senderId}`); // Debug
        clearTimeout(existingTimeout);
      }

      // Set new timeout to automatically stop typing after 3 seconds
      const timeoutId = setTimeout(() => {
        console.log(`[Socket] Auto stop typing for ${senderId}`); // Debug
        io.to(recipient?.socketId).emit("userStoppedTyping", { senderId });
        typingUsers.delete(senderId);
      }, 3000);

      typingUsers.set(senderId, timeoutId);
      console.log(
        `[Socket] Current typing users:`,
        Array.from(typingUsers.keys())
      ); // Debug
    });

    socket.on("stopTyping", ({ senderId, receiverId }) => {
      console.log(
        `[Socket] Received stopTyping from ${senderId} to ${receiverId}`
      ); // Debug

      if (!senderId || !receiverId) {
        console.warn("[Socket] Invalid stopTyping event - missing IDs");
        return;
      }

      const timeoutId = typingUsers.get(senderId);
      if (timeoutId) {
        console.log(`[Socket] Clearing timeout for ${senderId}`); // Debug
        clearTimeout(timeoutId);
        typingUsers.delete(senderId);
      }

      const recipient = onlineUsers.find((user) => user.userId === receiverId);
      if (recipient) {
        console.log(
          `[Socket] Emitting userStoppedTyping to ${recipient.socketId}`
        ); // Debug
        io.to(recipient.socketId).emit("userStoppedTyping", { senderId });
      }
    });

    // In your socket.js file
    // socket.on("typing", ({ senderId, receiverId, chatId }) => {
    //   console.log(`Typing from ${senderId} to ${receiverId} in chat ${chatId}`);

    //   const recipient = onlineUsers.find((user) => user.userId === receiverId);
    //   if (recipient) {
    //     console.log(`Forwarding to ${recipient.socketId}`);
    //     io.to(recipient.socketId).emit("userTyping", {
    //       senderId,
    //       chatId, // Include chatId in the forwarded event
    //     });
    //   }
    // });

    // socket.on("stopTyping", ({ senderId, receiverId, chatId }) => {
    //   const recipient = onlineUsers.find((user) => user.userId === receiverId);
    //   if (recipient) {
    //     io.to(recipient.socketId).emit("userStoppedTyping", {
    //       senderId,
    //       chatId,
    //     });
    //   }
    // });
    socket.on("messageReaction", ({ messageId, emoji }) => {
      console.log(`Reaction added to message ${messageId}: ${emoji}`);

      // Broadcast the reaction to all clients
      io.emit("updateMessageReaction", { messageId, emoji });
    });

    // // Handle the unlike event
    // socket.on("unlike", (data) => {
    //   console.log(data);
    //   // Broadcast the update_like event to all clients
    //   io.emit("update_like", data); // data contains postId and likesCount
    // });

    // socket.on("book-gig", (gigData) => {
    //   console.log("Gig booked:", gigData);

    //   // Emit gig booking notification to all clients
    //   io.emit("gig-booked", gigData);
    // });
    // socket.on("cancel-gig", (gigData) => {
    //   console.log("Gig booked:", gigData);

    //   // Emit gig booking notification to all clients
    //   io.emit("gig-canceled", gigData);
    // });

    // Store userId and join room
    socket.on("joinRoom", ({ userId }) => {
      if (userId?._id) {
        socket.userId = userId._id;
        socket.join(userId._id); // Join the user's personal room
        console.log(`User ${userId._id} joined their room.`);
      } else {
        console.warn("Invalid userId received.");
      }
    });

    // Send notification
    socket.on(
      "sendNotification",
      ({ gigid, myid, recipient, recipientId, message }) => {
        console.log(
          `Attempting to send notification to ${recipientId}: ${message}`
        ); // Log attempt

        const rec = onlineUsers.find((user) => user.userId === recipientId);

        if (rec && recipient.socketId !== socket.id) {
          console.log(
            `Sending notification to socket ${recipient.socketId}: ${message}`
          );

          io.to(recipient.socketId).emit("notification", {
            gigid,
            postedBy: myid,
            data: { _id: recipientId },
            message: `Hello ${recipient?.firstname}, ${message}`,
          });
        } else {
          console.warn(
            "Recipient offline, cannot send notification, or invalid recipient."
          );
          // Optional: Store notification in the database for offline users
        }
      }
    );

    // Handle notifications
    // socket.on("sendNotification", ({ otheruser, message }) => {
    //   const user = onlineUsers.find((user) => user.userId === otheruser?._id);
    //   console.log("Online Users:", user);

    //   if (user) {
    //     console.log("Message sent via socketId:", user);

    //     io.to(user.socketId).emit("notification", {
    //       message: `Hello ${otheruser?.firstname}, ${message}`,
    //       data: otheruser,
    //     });
    //   } else {
    //     console.log("User not found or offline.");
    //   }
    // });

    // Handle the gigBooked event
    // Handle the gigBooked event
    socket.on("gigBooked", ({ gigId, bookCount }) => {
      console.log(`Gig ${gigId} booked, new bookCount: ${bookCount}`);

      // Broadcast the updated bookCount to all clients
      io.emit("updateBookCount", { gigId, bookCount });
      console.log(`Emitted updateBookCount for gig ${gigId}`);
    });
    socket.on("cancelBooking", ({ gigId, bookCount }) => {
      console.log(`Gig ${gigId} booked, new bookCount: ${bookCount}`);

      // Broadcast the updated bookCount to all clients
      io.emit("updateBookCount", { gigId, bookCount });
      console.log(`Emitted updateBookCount for gig ${gigId}`);
    });

    // In your socket.js file
    socket.on("gigBookinMusician", ({ gigId, musicianId, isTaken, title }) => {
      console.log(`Gig ${gigId} booked by musician ${musicianId}`);

      // Find the musician's socket ID
      const musician = onlineUsers.find((user) => user.userId === musicianId);

      if (musician) {
        // Notify the musician directly
        io.to(musician.socketId).emit("musicianBooked", {
          gigId,
          message: `You have been booked for the ${title} gig `,
        });
      }

      // Broadcast the updated gig status to all clients
      io.emit("updateGigStatus", { gigId, isTaken });
    });
    socket.on("gigCanceled", ({ gigId, bookCount }) => {
      console.log(`Gig ${gigId} booked, new bookCount: ${bookCount}`);

      // Broadcast the updated bookCount to all clients
      io.emit("updateBookCount", { gigId, bookCount });
      console.log(`Emitted updateBookCount for gig ${gigId}`);
    });

    socket.on("updateGigStatus", ({ gigId, isPending, isTaken }) => {
      // Broadcast to all connected clients except the sender
      socket.broadcast.emit("gigStatusUpdated", { gigId, isPending, isTaken });
    });
    socket.on("disconnect", () => {
      onlineUsers = onlineUsers.filter((user) => user.socketId !== socket.id);
      io.emit("getOnlineUsers", onlineUsers);
    });
  });
};

const getSocket = () => {
  if (!io) {
    throw new Error("Socket.io not initialized!");
  }
  return io;
};

module.exports = { initSocket, getSocket };
