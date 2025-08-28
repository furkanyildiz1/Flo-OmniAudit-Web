// mock-api/server.cjs
const path = require("path");
const jsonServer = require("json-server");
const cors = require("cors");

const server = jsonServer.create();
const router = jsonServer.router(path.join(__dirname, "db.json"));
const middlewares = jsonServer.defaults();

server.use(cors({
  origin: true,                 // tüm origin'ler
  credentials: true,
  methods: ["GET","POST","PUT","PATCH","DELETE","OPTIONS"],
  allowedHeaders: ["Content-Type","Authorization","X-Requested-With"]
}));

server.use(jsonServer.bodyParser);
server.use(middlewares);

// isteğe küçük gecikme (demo için)
server.use((req, res, next) => setTimeout(next, 200));

// Hem / hem /api altından aynı koleksiyonları sun
server.use("/api", router);
server.use("/", router);

const PORT = 4000;
server.listen(PORT, () => {
  console.log(`mock-api ready on http://localhost:${PORT} and /api/*`);
});
