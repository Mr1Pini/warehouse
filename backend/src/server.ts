import "dotenv/config";
import { env } from "./config/env";
import app from "./app";
import { startExpiryWatcher } from "./modules/notifications";

app.listen(env.PORT, () => {
  console.log(`Tiger Tea Inventory API: http://localhost:${env.PORT}`);
  startExpiryWatcher();
});
