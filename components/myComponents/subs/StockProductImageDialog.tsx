"use client"

import Image from "next/image"
import { useEffect, useRef, useState } from "react"
import { Camera, ImagePlus, Loader2, ScanFace } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

const MAX_IMAGE_SIZE = 8 * 1024 * 1024

export function StockProductImageDialog({
  productName,
  imageUrl,
  onImageSaved,
}: {
  productName: string
  imageUrl?: string
  onImageSaved: (imageUrl: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [cameraActive, setCameraActive] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState("")
  const [saving, setSaving] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const previewObjectUrlRef = useRef<string | null>(null)

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }

  const clearPreviewObjectUrl = () => {
    if (previewObjectUrlRef.current) URL.revokeObjectURL(previewObjectUrlRef.current)
    previewObjectUrlRef.current = null
  }

  useEffect(() => {
    if (!open || !cameraActive) return
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraActive(false)
      toast.error("Camera access is not supported in this browser. Choose an image instead.")
      return
    }
    let active = true
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false })
      .then((stream) => {
        if (!active) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) videoRef.current.srcObject = stream
      })
      .catch((error: unknown) => {
        console.error("Unable to start product photo camera", error)
        setCameraActive(false)
        toast.error("Unable to access the camera. Check browser permissions or choose an image.")
      })
    return () => {
      active = false
      stopCamera()
    }
  }, [cameraActive, open])

  useEffect(() => {
    if (open) return
    stopCamera()
    setCameraActive(false)
    setSelectedFile(null)
    setPreviewUrl("")
    clearPreviewObjectUrl()
    if (fileInputRef.current) fileInputRef.current.value = ""
  }, [open])

  useEffect(() => () => {
    stopCamera()
    clearPreviewObjectUrl()
  }, [])

  const selectImage = (file: File) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Choose a JPEG, PNG, or WebP image.")
      return
    }
    if (file.size > MAX_IMAGE_SIZE) {
      toast.error("Image must be 8 MB or smaller.")
      return
    }
    stopCamera()
    setCameraActive(false)
    clearPreviewObjectUrl()
    const objectUrl = URL.createObjectURL(file)
    previewObjectUrlRef.current = objectUrl
    setSelectedFile(file)
    setPreviewUrl(objectUrl)
  }

  const capturePhoto = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      toast.error("The camera is not ready yet.")
      return
    }
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, video.videoHeight))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)
    const context = canvas.getContext("2d")
    if (!context) {
      toast.error("Unable to capture the photo.")
      return
    }
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob((blob) => {
      if (!blob) {
        toast.error("Unable to capture the photo.")
        return
      }
      selectImage(new File([blob], "product-photo.jpg", { type: "image/jpeg" }))
    }, "image/jpeg", 0.85)
  }

  const saveImage = async () => {
    if (!selectedFile || !productName.trim()) return
    setSaving(true)
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => {
          if (typeof reader.result === "string") resolve(reader.result)
          else reject(new Error("Could not read the selected image."))
        }
        reader.onerror = () => reject(reader.error || new Error("Could not read the selected image."))
        reader.readAsDataURL(selectedFile)
      })
      const response = await fetch("/api/inventory/stock/product-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productName, image: dataUrl }),
      })
      const result = await response.json()
      if (!response.ok || typeof result.imageUrl !== "string") {
        throw new Error(result.error || "Unable to save product image.")
      }
      onImageSaved(result.imageUrl)
      toast.success("Product image saved.")
      setOpen(false)
    } catch (error) {
      console.error("Unable to save product image", error)
      toast.error(error instanceof Error ? error.message : "Unable to save product image.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="icon" className="h-9 w-9" aria-label={`Add photo for ${productName}`} title="Add product photo" disabled={!productName.trim()}>
          <Camera className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Product photo</DialogTitle>
          <DialogDescription>Capture or choose an image for {productName}. Products not in the catalog will be created when the image is saved.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          {cameraActive ? (
            <video ref={videoRef} autoPlay muted playsInline className="aspect-video w-full rounded-lg bg-black object-contain" />
          ) : previewUrl ? (
            <div className="relative aspect-video overflow-hidden rounded-lg bg-muted">
              <Image src={previewUrl} alt={`Preview for ${productName}`} fill unoptimized className="object-contain" />
            </div>
          ) : imageUrl ? (
            <div className="relative aspect-video overflow-hidden rounded-lg bg-muted">
              <Image src={imageUrl} alt={`Current image for ${productName}`} fill unoptimized className="object-contain" />
            </div>
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">No product image yet</div>
          )}
          <div className="flex flex-wrap gap-2">
            {cameraActive ? (
              <Button type="button" onClick={capturePhoto} className="gap-2"><ScanFace className="h-4 w-4" />Capture photo</Button>
            ) : (
              <Button type="button" variant="outline" onClick={() => setCameraActive(true)} className="gap-2"><Camera className="h-4 w-4" />Use camera</Button>
            )}
            <Button type="button" variant="outline" onClick={() => fileInputRef.current?.click()} className="gap-2"><ImagePlus className="h-4 w-4" />Browse image</Button>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => {
              const file = event.target.files?.[0]
              if (file) selectImage(file)
            }} />
          </div>
          <p className="text-xs text-muted-foreground">Images up to 8 MB are supported.</p>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
          <Button type="button" onClick={saveImage} disabled={!selectedFile || saving} className="gap-2">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            Save photo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
