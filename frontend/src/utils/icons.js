import { File, FileAudio, FileImage, FileText, FileVideo } from 'lucide-react'

// Which icon to show for each kind of file
export const kindIcon = {
  image: FileImage,
  video: FileVideo,
  audio: FileAudio,
  pdf: FileText,
  other: File,
}