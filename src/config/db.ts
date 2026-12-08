
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";

const caPath = process.env.DB_SSL_CA_PATH;

if (!caPath) {
  throw new Error("DB_SSL_CA_PATH belum diatur");
}

const resolvedCaPath = path.resolve(process.cwd(), caPath);

if (!fs.existsSync(resolvedCaPath)) {
  throw new Error("File CA Certificate tidak ditemukan");
}


const pool = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,

  ssl: {
    ca: fs.readFileSync(resolvedCaPath, "utf8"),
    rejectUnauthorized: true,
  },

  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,

  connectTimeout: 20000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  maxIdle: 10,
  idleTimeout: 60000,
});


// const pool = mysql.createPool({
//   host: process.env.DB_HOST,
//   port: Number(process.env.DB_PORT),
//   user: process.env.DB_USER,
//   password: process.env.DB_PASSWORD,
//   database: process.env.DB_NAME,

//   ssl: {
//     ca: fs.readFileSync(resolvedCaPath, "utf8"),
//     rejectUnauthorized: true,
//   },

//   waitForConnections: true,
//   connectionLimit: 10,
//   queueLimit: 0,
// });

export default pool;
