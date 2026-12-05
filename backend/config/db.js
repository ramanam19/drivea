import 'dotenv/config'
import { neon } from '@neondatabase/serverless'

// "sql" is a function: sql`SELECT * FROM users WHERE id = ${id}`
// Values in ${...} are sent safely as parameters (this prevents SQL injection).
const sql = neon(process.env.DATABASE_URL)

export default sql