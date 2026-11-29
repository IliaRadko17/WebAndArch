const { createApp } = require("./app");

const PORT = Number(process.env.PORT || 8080);
const app = createApp();
app.listen(PORT, () => console.log(JSON.stringify({ level: "info", msg: `server listening on :${PORT}` })));
