import { createApp } from './app';
import { loadConfig } from './config';

const config = loadConfig();
const app = createApp();

app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`CivicEye API listening on :${config.PORT} (${config.NODE_ENV})`);
});
