import { MongoClient } from "mongodb";
if (!process.env.MONGODB_URI) throw new Error("Add MONGODB_URI to .env.local");
const client = new MongoClient(process.env.MONGODB_URI, {
  serverSelectionTimeoutMS: 8000,
});
try {
  const db = client.db(process.env.MONGODB_DB || "research_p3");
  await db.command({ ping: 1 });
  console.log("MongoDB connected | " + db.databaseName);
} catch (error) {
  console.error(
    "Connection failed. Check URI, database user and IP access.",
    error.name,
  );
  process.exitCode = 1;
} finally {
  await client.close();
}
