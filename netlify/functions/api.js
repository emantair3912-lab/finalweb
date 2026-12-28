const serverless = require('serverless-http');
const { app, connectDB } = require('../../server');

const handler = serverless(app);

exports.handler = async (event, context) => {
    await connectDB();
    return handler(event, context);
};