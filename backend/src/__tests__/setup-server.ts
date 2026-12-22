import type { Server } from "http";
import { closePdfBrowser } from "../modules/reports";
import { startTestServer } from "./fixtures";

let server: Server;

beforeAll(async () => {
  server = await startTestServer();
});

afterAll(async () => {
  await closePdfBrowser();
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});
