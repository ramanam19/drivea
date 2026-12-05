import 'dotenv/config'
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

// Fail early, with a clear message, if something is missing from .env
const required = [
  'S3_BUCKET',
  'AWS_ENDPOINT_URL_S3',
  'AWS_REGION',
  'AWS_ACCESS_KEY_ID',
  'AWS_SECRET_ACCESS_KEY',
]
const missing = required.filter((name) => !process.env[name])
if (missing.length > 0) {
  throw new Error(`Missing environment variables in .env: ${missing.join(', ')}`)
}

export const BUCKET = process.env.S3_BUCKET

const s3 = new S3Client({
  endpoint: process.env.AWS_ENDPOINT_URL_S3,
  region: process.env.AWS_REGION,
  forcePathStyle: true, // Neon only supports path-style addresses
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
  // Newer AWS SDKs add extra checksum headers by default, which some
  // S3-compatible services don't expect. Only send them when required.
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
})

export async function putObject(key, body, contentType) {
  await s3.send(
    new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body, ContentType: contentType })
  )
}

// Deleting many objects: one request each, and one failure doesn't stop the rest
export async function deleteObjects(keys) {
  const results = await Promise.allSettled(
    keys.map((Key) => s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key })))
  )
  results.forEach((result, i) => {
    if (result.status === 'rejected') {
      console.error('Could not delete object', keys[i], result.reason?.message)
    }
  })
}

// A temporary link (5 minutes) the browser can use to download or preview a file
export async function getDownloadUrl(key, filename, { inline }) {
  // RFC 5987 encoding so names with spaces or non-English letters work
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase()
  )
  const disposition = `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encoded}`

  return getSignedUrl(
    s3,
    new GetObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ResponseContentDisposition: disposition,
    }),
    { expiresIn: 300 }
  )
}