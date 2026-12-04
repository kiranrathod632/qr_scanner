import mongoose from "mongoose";
export const connectDB = async () => {
  try {
    const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
    if (!uri) throw new Error("MONGODB_URI not found in environment variables");
    
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000, // 10 seconds ke andar server select na ho toh error throw kare
    });
    console.log("Database connected");
  } catch (error) {
    console.error("MongoDB connection error:", error.message);
    throw error; // Zaroori hai: error ko upar throw karein, taaki app.listen start na ho
  }
};