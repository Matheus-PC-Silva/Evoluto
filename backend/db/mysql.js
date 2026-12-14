// Pool de conexões com o MySQL (mysql2/promise).
// O pool reaproveita conexões abertas em vez de abrir uma nova a cada requisição.
import 'dotenv/config';
import mysql from 'mysql2/promise';

const db = mysql.createPool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME ?? 'evoluto',
  waitForConnections: true,
  connectionLimit: 10,
  charset: 'utf8mb4',
});

export default db;
