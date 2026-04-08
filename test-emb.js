const { GoogleGenerativeAI } = require('@google/generative-ai');
const ai = new GoogleGenerativeAI('AIzaSyAF1c_i20SmGCUP9JbuSU8qajgg_QOXZO0');
ai.getGenerativeModel({model: 'models/text-embedding-004'}).embedContent('test').then(() => console.log('success-emb')).catch(console.error);
ai.getGenerativeModel({model: 'models/gemini-1.5-pro'}).generateContent('test').then(() => console.log('success-gen')).catch(console.error);
