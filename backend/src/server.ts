import "dotenv/config";
import { createApp } from "./app.js";
import { createContainer } from "./container.js";

const port = Number(process.env.PORT ?? 3001);
const container = createContainer();
const app = createApp(container);

app.listen(port, () => {
  console.log(`RapidDispatch backend listening on http://localhost:${port}`);
});
