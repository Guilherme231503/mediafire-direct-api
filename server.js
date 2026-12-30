// Servidor para rodar no PC ou em qualquer VPS: npm start
import { createServer } from "node:http";
import { nodeHandler } from "./src/node.js";

const port = process.env.PORT || 3000;
createServer(nodeHandler).listen(port, () => console.log(`API em http://localhost:${port}`));
