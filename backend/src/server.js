import "dotenv/config";
import app from "./app.js";

const PORT = process.env.PORT || 4000;

app.listen(
  PORT,
  process.env.NODE_ENV === "production" ? "0.0.0.0" : "127.0.0.1",
  () => {
    console.log(`Server is running on port ${PORT}`);
  },
);
