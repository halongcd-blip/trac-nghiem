const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = process.env.PORT || 3000;

app.use(express.static("public"));

let players = [];
let currentQuestion = 0;
let questions = require("./questions.json"); // chứa 20 câu hỏi

io.on("connection", (socket) => {
  console.log("🔌 Người dùng kết nối:", socket.id);

  socket.on("join", ({ name, className }) => {
    players.push({ id: socket.id, name, className, score: 0 });
    socket.emit("joined");
  });

  socket.on("answer", ({ selected }) => {
    if (currentQuestion >= questions.length) return;

    const q = questions[currentQuestion];
    const player = players.find((p) => p.id === socket.id);
    if (!player || player.answered) return;

    const elapsed = (Date.now() - q.startTime) / 1000;
    let points = 0;
    if (selected === q.answer) {
      if (elapsed <= 5) points = 10;
      else if (elapsed <= 15) points = Math.max(1, 10 - Math.floor(elapsed));
    }
    player.score += points;
    player.answered = true;
  });

  socket.on("mc-start-question", () => {
    if (currentQuestion < questions.length) {
      const q = questions[currentQuestion];
      q.startTime = Date.now();
      players.forEach((p) => (p.answered = false));
      io.emit("new-question", {
        qNumber: currentQuestion + 1,
        question: q.question,
        options: q.options
      });
    }
  });

  socket.on("mc-end-question", () => {
    const q = questions[currentQuestion];
    io.emit("show-answer", { correct: q.options[q.answer] });

    const leaderboard = [...players]
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
    io.emit("leaderboard", { leaderboard });
  });

  socket.on("mc-next-question", () => {
    currentQuestion++;
    if (currentQuestion >= questions.length) {
      io.emit("game-over");
    }
  });

  socket.on("disconnect", () => {
    players = players.filter((p) => p.id !== socket.id);
  });
});

server.listen(PORT, () => console.log(`🚀 Server chạy tại cổng ${PORT}`));
