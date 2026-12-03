import { MongoClient, type Db } from 'mongodb';

let client: MongoClient | null = null;

/** One shared connection for the whole process. */
export async function connectMongo(uri: string): Promise<Db> {
  if (!client) {
    client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000, compressors: ['zlib'] });
    await client.connect();
  }
  return client.db();
}

export async function closeMongo(): Promise<void> {
  await client?.close();
  client = null;
}
