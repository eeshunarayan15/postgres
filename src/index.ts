import { Client } from "pg";
import express from "express";
const pgClient = new Client({
  user: "postgres",
  host: "localhost",
  database: "mydb",
  password: "postgres",
  port: 5432,
});
const app = express();
app.use(express.json());
pgClient.connect();
// async function connectAndQuery() {
//   try {
//     // Connect to PostgreSQL
//     await pgClient.connect();
//     console.log("Connected to PostgreSQL");

//     // Example query
//     const res = await pgClient.query("SELECT * FROM users;");
//     console.log("Current time:",res);

//     // Remember to close connection when done
//     await pgClient.end();
//   } catch (err) {
//     console.error("Error connecting to PostgreSQL:", err);
//   }
// }

// connectAndQuery();

app.post("/signup", async (req, res) => {
  try {
    const { username, email, password } = req.body;
    const insertQuery = ` INSERT INTO users (username,email,password) VALUES('${username}','${email}','${password}')`;
    const query =
      "INSERT INTO users (username, email, password) VALUES ($1, $2, $3) RETURNING *";
    const values = [username, email, password];

    const result = await pgClient.query(query, values);
    res.status(201).json({ success: true, user: result.rows[0] });
  } catch (err) {
    console.error("Error inserting user:", err);
    const errorMessage = err instanceof Error ? err.message : String(err);
    res.status(500).json({ success: false, errorMessage });
  }
});

app.post("/address", async (req, res) => {
  try {
    const { username, email, password, city, country, street, pincode } =
      req.body;

    await pgClient.query("BEGIN");

    let userResult;
    try {
      userResult = await pgClient.query(
        `INSERT INTO users (username, email, password)
         VALUES ($1, $2, $3)
         RETURNING id, username, email`,
        [username, email, password]
      );
    } catch (error) {
      // 👇 Quick fix: tell TS what kind of error this is
      const err = error as { code?: string; detail?: string };

      if (err.code === "23505") {
        if (err.detail?.includes("(username)")) {
          await pgClient.query("ROLLBACK");
          return res.status(400).json({ error: "Username already exists" });
        }
        if (err.detail?.includes("(email)")) {
          await pgClient.query("ROLLBACK");
          return res.status(400).json({ error: "Email already exists" });
        }
        await pgClient.query("ROLLBACK");
        return res.status(400).json({ error: "User already exists" });
      }
      throw err;
    }

    const user_id = userResult.rows[0].id;

    await pgClient.query(
      `INSERT INTO addresses (user_id, city, country, street, pincode)
       VALUES ($1, $2, $3, $4, $5)`,
      [user_id, city, country, street, pincode]
    );

    await pgClient.query("COMMIT");

    res.status(201).json({ success: true, user: userResult.rows[0] });
  } catch (error) {
    await pgClient.query("ROLLBACK");
    console.error("Transaction error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});


app.get("/better-metadata", async (req, res)=>{
  try {
    const id = req.query.id;

    const sql = `SELECT users.id , users.username,users.email,
  addresses.city,addresses.country,addresses.street,addresses.pincode
   FROM users JOIN addresses ON users.id= addresses.user_id WHERE users.id=$1;`;
    const response = await pgClient.query(sql, [id]);
    res.status(200).json({response:response.rows});
  } catch (error) {
    console.log("error", error)
}

})


app.listen(3000, () => console.log("Server running on port 3000"));
