const cloudinary = require('cloudinary').v2;
const { CloudinaryStorage } = require('multer-storage-cloudinary');

// Configure Cloudinary using environment variables
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Setup dynamic storage engine factory
const getStorage = (folderName) => {
  return new CloudinaryStorage({
    cloudinary: cloudinary,
    params: {
      folder: folderName,
      // allow various formats based on need; multer fileFilter will restrict further
      allowed_formats: ['jpg', 'png', 'jpeg', 'webp', 'pdf'],
    },
  });
};

module.exports = {
  cloudinary,
  getStorage,
};
