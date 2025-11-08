/* eslint-disable no-undef */
import multer, { diskStorage, MulterError } from 'multer';
import { join, parse, extname, basename, dirname } from 'path';
import { existsSync, mkdirSync, unlinkSync } from 'fs';
import sharp from 'sharp';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

class UploadMiddleware {
  constructor() {
    this.uploadsDir = join(__dirname, '../uploads');
    this.ensureUploadsDir();
    
    this.allowedMimeTypes = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/gif': 'gif',
      'image/webp': 'webp',
      'image/svg+xml': 'svg'
    };

    this.MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB Max size
  }

  ensureUploadsDir() {
    if (!existsSync(this.uploadsDir)) {
      mkdirSync(this.uploadsDir, { recursive: true });
    }
  }

  createStorage(options = {}) {
    const {
      subfolder = '',
      filenamePrefix = 'file',
      useOriginalName = false
    } = options;

    return diskStorage({
      destination: (req, file, cb) => {
        const destPath = subfolder ? join(this.uploadsDir, subfolder) : this.uploadsDir;
        if (!existsSync(destPath)) mkdirSync(destPath, { recursive: true });
        cb(null, destPath);
      },
      filename: (req, file, cb) => {
        try {
          const fileExtension = this.allowedMimeTypes[file.mimetype] || 'jpg';
          let filename;

          if (useOriginalName) {
            const originalName = parse(file.originalname).name;
            filename = `${originalName}-${Date.now()}.${fileExtension}`;
          } else {
            const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
            filename = `${filenamePrefix}-${uniqueSuffix}.${fileExtension}`;
          }

          filename = filename.replace(/[^a-zA-Z0-9.-]/g, '_');
          cb(null, filename);
        } catch (error) {
          cb(error);
        }
      }
    });
  }

  fileFilter(req, file, cb) {
    try {
      if (!this.allowedMimeTypes[file.mimetype]) {
        return cb(new Error(`Invalid file type. Allowed types: ${Object.keys(this.allowedMimeTypes).join(', ')}`), false);
      }

      const fileExtension = extname(file.originalname).toLowerCase();
      const dangerousExtensions = ['.exe', '.bat', '.cmd', '.sh', '.php', '.js', '.html', '.htm'];
      
      if (dangerousExtensions.includes(fileExtension)) {
        return cb(new Error('File type not allowed for security reasons'), false);
      }

      if (file.size > this.MAX_FILE_SIZE) {
        return cb(new Error(`File too large. Maximum size: ${this.MAX_FILE_SIZE / 1024 / 1024}MB`), false);
      }

      cb(null, true);
    } catch (error) {
      cb(error, false);
    }
  }

  createUploader(options = {}) {
    const config = {
      storage: this.createStorage(options),
      fileFilter: this.fileFilter.bind(this),
      limits: { fileSize: this.MAX_FILE_SIZE, files: options.maxFiles || 1 }
    };
    return multer(config);
  }

  uploadSingle(fieldName = 'image', options = {}) {
    const uploader = this.createUploader(options);
    return (req, res, next) => {
      uploader.single(fieldName)(req, res, (err) => {
        if (err) return this.handleUploadError(res, err);
        next();
      });
    };
  }

  uploadMultiple(fieldName = 'images', maxCount = 5, options = {}) {
    const uploader = this.createUploader({ ...options, maxFiles: maxCount });
    return (req, res, next) => {
      uploader.array(fieldName, maxCount)(req, res, (err) => {
        if (err) return this.handleUploadError(res, err);
        next();
      });
    };
  }

  uploadAndProcess(fieldName = 'image', processingOptions = {}) {
    const uploadMiddleware = this.uploadSingle(fieldName);
    return [
      uploadMiddleware,
      this.cleanupOnError(),
      async (req, res, next) => {
        try {
          if (!req.file) return next();

          const validation = await this.validateImage(req.file.path, processingOptions);
          const processedInfo = await this.processImageAdvanced(req, req.file.path, processingOptions);

          req.fileInfo = {
            originalName: req.file.originalname,
            filename: processedInfo.filename,
            sizes: processedInfo.sizes,
            dimensions: validation,
            mimeType: req.file.mimetype,
            size: req.file.size,
            url: this.getFileUrl(req, processedInfo.filename),
            urls: processedInfo.urls
          };

          next();
        } catch (error) {
          this.cleanupFile(req.file?.filename);
          return this.handleUploadError(res, error);
        }
      }
    ];
  }

  async processImageAdvanced(req, filePath, options = {}) {
    const {
      quality = 80,
      generateSizes = true,
      sizes = {
        thumbnail: { width: 150, height: 150, fit: 'cover' },
        small: { width: 400, height: 300, fit: 'inside' },
        medium: { width: 800, height: 600, fit: 'inside' },
        large: { width: 1200, height: 900, fit: 'inside' }
      }
    } = options;

    const filename = basename(filePath);
    const fileKey = basename(filePath, extname(filePath));
    const processedImages = {};

    try {
      const optimizedFilename = `optimized-${filename}`;
      const optimizedPath = join(dirname(filePath), optimizedFilename);

      await sharp(filePath)
        .jpeg({ quality: Math.min(quality, 100), progressive: true, mozjpeg: true })
        .toFile(optimizedPath);

      processedImages.original = optimizedFilename;

      if (generateSizes) {
        for (const [sizeName, sizeConfig] of Object.entries(sizes)) {
          const sizeFilename = `${fileKey}-${sizeName}.jpg`;
          const sizePath = join(dirname(filePath), sizeFilename);

          await sharp(filePath)
            .resize(sizeConfig.width, sizeConfig.height, {
              fit: sizeConfig.fit,
              position: 'center',
              withoutEnlargement: true
            })
            .jpeg({ quality: Math.min(quality, 90), progressive: true })
            .toFile(sizePath);

          processedImages[sizeName] = sizeFilename;
        }
      }

      unlinkSync(filePath);

      return {
        filename: optimizedFilename,
        sizes: processedImages,
        urls: this.generateUrls(req, processedImages)
      };
    } catch (error) {
      Object.values(processedImages).forEach((filename) => {
        this.cleanupFile(filename);
      });
      throw new Error(`Image processing failed: ${error.message}`);
    }
  }

  async validateImage(filePath, options = {}) {
    const {
      minWidth = 50,
      minHeight = 50,
      maxWidth = 4000,
      maxHeight = 4000,
      aspectRatio = null
    } = options;

    try {
      const metadata = await sharp(filePath).metadata();

      if (metadata.width < minWidth || metadata.height < minHeight) {
        throw new Error(`Image too small. Minimum: ${minWidth}x${minHeight}px`);
      }

      if (metadata.width > maxWidth || metadata.height > maxHeight) {
        throw new Error(`Image too large. Maximum: ${maxWidth}x${maxHeight}px`);
      }

      if (aspectRatio) {
        const ratio = metadata.width / metadata.height;
        const [targetWidth, targetHeight] = aspectRatio.split(':').map(Number);
        const targetRatio = targetWidth / targetHeight;

        if (Math.abs(ratio - targetRatio) > 0.1) {
          throw new Error(`Image aspect ratio must be ${aspectRatio}`);
        }
      }

      return {
        width: metadata.width,
        height: metadata.height,
        format: metadata.format,
        size: metadata.size,
        hasAlpha: metadata.hasAlpha
      };
    } catch (error) {
      throw new Error(`Image validation failed: ${error.message}`);
    }
  }

  handleUploadError(res, error) {
    console.error('Upload error:', error);
    let message = 'File upload failed';
    let status = 400;

    if (error instanceof MulterError) {
      switch (error.code) {
        case 'LIMIT_FILE_SIZE':
          message = 'File too large';
          status = 413;
          break;
        case 'LIMIT_FILE_COUNT':
          message = 'Too many files';
          status = 413;
          break;
        case 'LIMIT_UNEXPECTED_FILE':
          message = 'Unexpected file field';
          break;
        default:
          message = 'Upload error';
      }
    }

    return res.status(status).json({
      success: false,
      message,
      code: error.code || 'UPLOAD_ERROR'
    });
  }

  cleanupOnError() {
    return (req, res, next) => {
      const originalSend = res.send;
      res.send = function (data) {
        if (res.statusCode >= 400) {
          UploadMiddleware.cleanupRequestFiles(req);
        }
        originalSend.call(this, data);
      };
      next();
    };
  }

  static cleanupRequestFiles(req) {
    if (req.file) UploadMiddleware.cleanupFile(req.file.filename);
    if (req.files) {
      const files = Array.isArray(req.files) ? req.files : Object.values(req.files).flat();
      files.forEach((file) => UploadMiddleware.cleanupFile(file.filename));
    }
  }

  static cleanupFile(filename) {
    try {
      if (!filename) return false;
      const filePath = join(process.cwd(), 'uploads', filename);
      if (existsSync(filePath)) {
        unlinkSync(filePath);
        return true;
      }
      return false;
    } catch (error) {
      console.error('File cleanup error:', error);
      return false;
    }
  }

  getFileUrl(req, filename) {
    if (!filename) return null;
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    return `${baseUrl}/uploads/${filename}`;
  }

  generateUrls(req, images) {
    const urls = {};
    Object.entries(images).forEach(([size, filename]) => {
      urls[size] = this.getFileUrl(req, filename);
    });
    return urls;
  }

  getFileInfo(req, file) {
    return {
      originalName: file.originalname,
      filename: file.filename,
      size: file.size,
      mimetype: file.mimetype,
      url: this.getFileUrl(req, file.filename)
    };
  }
}

// Default instance
const uploadMiddleware = new UploadMiddleware();

// Export ready to use middlewares
const upload = uploadMiddleware.createUploader();
const uploadSingle = uploadMiddleware.uploadSingle.bind(uploadMiddleware);
const uploadMultiple = uploadMiddleware.uploadMultiple.bind(uploadMiddleware);
const uploadAndProcess = uploadMiddleware.uploadAndProcess.bind(uploadMiddleware);

export default {
  UploadMiddleware,
  uploadMiddleware,
  upload,
  uploadSingle,
  uploadMultiple,
  uploadAndProcess,
  processImage: uploadMiddleware.processImageAdvanced.bind(uploadMiddleware),
  validateImage: uploadMiddleware.validateImage.bind(uploadMiddleware),
  deleteFile: UploadMiddleware.cleanupFile,
  getFileUrl: uploadMiddleware.getFileUrl.bind(uploadMiddleware),
  allowedMimeTypes: uploadMiddleware.allowedMimeTypes,
  MAX_FILE_SIZE: uploadMiddleware.MAX_FILE_SIZE
};

export { uploadAndProcess };
