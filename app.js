// const express = require("express");
// const connectToDb = require("./config/connectToDb");
// const requistsSender = require("./config/requistsSender");
// const { notFound, errorHandler } = require("./models/error");
// const cors = require("cors");
// require("dotenv").config();
// const xss = require("xss-clean");
// const ratelimiting = require("express-rate-limit");
// const helmet = require("helmet");
// const hpp = require("hpp");
// const path = require("path");

// const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);

// // app.use(cors());
// // app.use(express.json());

// const app = express();

// connectToDb();

// // middlewares
// app.use(express.json());

// // prevet xss atacks
// app.use(xss());

// // security headers (helmet)
// app.use(helmet());

// // prevent http param polution
// app.use(hpp());

// app.use(cors({ origin: true }));

// app.use("/api/auth", require("./routes/authRoute"));
// app.use("/api/users", require("./routes/usersRoute"));
// app.use("/api/posts", require("./routes/postsRoute"));
// app.use("/api/comments", require("./routes/commentsRoute"));
// app.use("/api/category", require("./routes/categoryRoute"));
// app.use("/api/password", require("./routes/passwordRoute"));
// app.use("/api/orders", require("./routes/orders"));

// // ✅ Stripe payment route (هنا)
// app.post("/payments/create", async (req, res) => {
//   try {
//     const total = Number(req.query.total);

//     const paymentIntent = await stripe.paymentIntents.create({
//       amount: Math.round(total * 100),
//       currency: "aed",
//       automatic_payment_methods: {
//         enabled: true,
//       },
//     });

//     res.status(201).json({
//       clientSecret: paymentIntent.client_secret,
//     });
//   } catch (error) {
//     console.error("Stripe error:", error.message);
//     res.status(500).json({ error: error.message });
//   }
// });

// app.use(notFound);
// app.use(errorHandler);

// const https = require("https");

// setInterval(() => {
//   https
//     .get("https://back-end-store-7vrx.onrender.com", (res) => {
//       console.log(`Status Code: ${res.statusCode}`);
//     })
//     .on("error", (err) => {
//       console.error(`Error: ${err.message}`);
//     });
// }, 600000); // Ping every 10 minutes

// // translate the website
// const translate = require("google-translate-api-x");

// const translateRoutes = require("./routes/translate");
// const router = require("./routes/authRoute");
// app.use("/api/translate", translateRoutes);

// app.post("/api/translate", async (req, res) => {
//   try {
//     const { text, targetLang } = req.body;
//     if (!text || !targetLang)
//       return res.status(400).json({ error: "Missing parameters" });

//     const result = await translate(text, { to: targetLang });
//     res.json({ translatedText: result.text });
//   } catch (error) {
//     console.error("Translation error:", error);
//     res
//       .status(500)
//       .json({ error: "Translation failed", details: error.message });
//   }
// });

// const PORT = process.env.PORT || 8000;

// app.listen(PORT, () => console.log("port is running 8000"));
require("dotenv").config();
const express = require("express");
const connectToDb = require("./config/connectToDb");
const { notFound, errorHandler } = require("./models/error");

const cors = require("cors");
const helmet = require("helmet");
const hpp = require("hpp");
const xss = require("xss-clean");
const rateLimit = require("express-rate-limit");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const translateRoutes = require("./routes/translate");

const app = express();

// Database connection
connectToDb();

// Security middlewares
app.use(helmet());
app.use(xss());
app.use(hpp());

// app.use(
//   cors({
//     origin: process.env.CLIENT_URL || "http://localhost:3000",
//     credentials: true,
//   })
// );
const allowedOrigins = ["http://localhost:3000", process.env.CLIENT_URL].filter(
  Boolean
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }

      return callback(new Error("Not allowed by CORS"));
    },
    credentials: true,
  })
);

// Parse JSON
app.use(express.json());

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

app.use("/api/auth", apiLimiter);
app.use("/api/password", apiLimiter);
app.use("/payments", apiLimiter);

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Backend is running",
  });
});

// API routes
app.use("/api/auth", require("./routes/authRoute"));
app.use("/api/users", require("./routes/usersRoute"));
app.use("/api/posts", require("./routes/postsRoute"));
app.use("/api/comments", require("./routes/commentsRoute"));
app.use("/api/category", require("./routes/categoryRoute"));
app.use("/api/password", require("./routes/passwordRoute"));
app.use("/api/orders", require("./routes/orders"));
app.use("/api/translate", translateRoutes);

// Stripe payment route
app.post("/payments/create", async (req, res) => {
  try {
    // IMPORTANT:
    // Never trust the amount sent by the frontend.
    // Calculate the actual amount using database product prices.
    const { total } = req.body;

    if (!Number.isFinite(total) || total <= 0) {
      return res.status(400).json({
        error: "Invalid payment amount",
      });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(total * 100),
      currency: "aed",
      automatic_payment_methods: {
        enabled: true,
      },
    });

    res.status(201).json({
      clientSecret: paymentIntent.client_secret,
    });
  } catch (error) {
    console.error("Stripe error:", error.message);

    res.status(500).json({
      error: "Payment creation failed",
    });
  }
});

// 404 and error handling
app.use(notFound);
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 8000;

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server is running on port ${PORT}`);
});

const https = require("https");

const PING_URL = "https://back-end-store-1.onrender.com";

setInterval(() => {
  https
    .get(PING_URL, (res) => {
      console.log(`Ping successful: ${res.statusCode}`);
      res.resume();
    })
    .on("error", (err) => {
      console.error("Ping failed:", err.message);
    });
}, 10 * 60 * 1000);

console.log("Ping service started: every 10 minutes");
