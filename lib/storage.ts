import { MongoClient, Binary } from "mongodb";

const cache = globalThis as typeof globalThis & {
  researchClient?: Promise<MongoClient>;
};

async function connect() {
  const uri = process.env.MONGODB_URI || process.env.SD_P3_MONGODB_URI;
  if (!uri) throw new Error("Set MONGODB_URI or SD_P3_MONGODB_URI in the server environment");
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  try {
    await client.connect();
    const db = client.db(process.env.MONGODB_DB || "research_p3");
    await Promise.all([
      db.collection("users").createIndex({ username: 1 }, { unique: true }),
      db
        .collection("sessions")
        .createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
      db
        .collection("limits")
        .createIndex({ expires: 1 }, { expireAfterSeconds: 0 }),
      db.collection("records").createIndex({ owner: 1, kind: 1 }),
    ]);
    return client;
  } catch (error) {
    await client.close();
    throw error;
  }
}

export async function database() {
  cache.researchClient ??= connect().catch((error) => {
    delete cache.researchClient;
    throw error;
  });
  return (await cache.researchClient).db(
    process.env.MONGODB_DB || "research_p3",
  );
}

export async function collection(name: string) {
  return (await database()).collection<{ _id: string; [key: string]: any }>(
    name,
  );
}

type RoomRow = {
  _id: string;
  id: string;
  owner: string;
  data: string;
  members: string[];
};
export async function rooms() {
  return (await database()).collection<RoomRow>("rooms");
}

export async function readRoom(id: string) {
  return (await rooms()).findOne({ _id: id });
}

export async function updateRoom(id: string, previous: string, data: string) {
  const result = await (
    await rooms()
  ).updateOne(
    { _id: id, data: previous },
    { $set: { data, members: JSON.parse(data).members } },
  );
  return result.matchedCount === 1;
}

export async function storeFile(
  key: string,
  bytes: ArrayBuffer,
  contentType = "application/octet-stream",
) {
  await (
    await collection("files")
  ).insertOne({
    _id: key,
    contentType,
    bytes: new Binary(new Uint8Array(bytes)),
  });
}

export async function loadFile(key: string) {
  const file = await (await collection("files")).findOne({ _id: key });
  return (
    file && {
      body: Uint8Array.from(file.bytes.buffer as Uint8Array),
      contentType: String(file.contentType),
    }
  );
}

export async function deleteFiles(keys: string[]) {
  await (await collection("files")).deleteMany({ _id: { $in: keys } });
}
