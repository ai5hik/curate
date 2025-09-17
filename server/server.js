import express from "express";
import cors from "cors";
import uploadRouter from "./upload.js";

const app = express();

app.use(cors());
app.use(express.json());
app.use("/uploads", express.static("uploads")); // serve files
app.use("/upload", uploadRouter);

app.listen(3000, () => console.log("✅ Server running at http://localhost:3000"));
