const { QdrantClient } = require('@qdrant/js-client-rest');
const client = new QdrantClient({url: 'http://localhost:6333'});
client.getCollections().then(console.log).catch(console.error);
