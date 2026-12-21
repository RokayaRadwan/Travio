require("dotenv").config();
const http = require("http");
const app = require("./src/app");
const { startLive } = require("./src/live");

const PORT = Number(process.env.PORT) || 3000;
const server = http.createServer(app);
startLive(server); // live updates share the API's port
server.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
