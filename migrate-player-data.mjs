import fs from 'node:fs/promises'
import mysql from 'mysql2/promise'

const sql = await fs.readFile(new URL('./migrations/001_player_saves.sql', import.meta.url), 'utf8')
const db = await mysql.createConnection({ uri: process.env.DATABASE_URL })
try {
  for (const statement of sql.split(';').map(part => part.trim()).filter(Boolean)) await db.query(statement)
  console.log('player save migration applied')
} finally {
  await db.end()
}
