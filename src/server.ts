import { buildApp } from './app.js';

const PORT = Number(process.env.PORT);
const JWT_SECRET = process.env.JWT_SECRET;

if (!PORT || !JWT_SECRET) {
  console.error('Error: missing PORT or JWT_SECRET in environment');
  process.exit(1);
}

const app = buildApp({ jwtSecret: JWT_SECRET });

app
  .listen({ port: PORT, host: '0.0.0.0' })
  .then(() => {
    app.log.info(`Swagger UI: http://localhost:${PORT}/docs`);
  })
  .catch((error) => {
    app.log.error(error);
    process.exit(1);
  });
