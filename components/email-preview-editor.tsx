'use client'

import { useEffect } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Loader2, Pencil, Eye } from 'lucide-react'

interface EmailPreviewEditorProps {
  subject?: string
  onSubjectChange?: (subject: string) => void
  customMessage: string
  onMessageChange: (message: string) => void
  previewHtml: string | null
  isLoadingPreview?: boolean
  onRequestPreview: () => void
  placeholder?: string
}

export function EmailPreviewEditor({
  subject,
  onSubjectChange,
  customMessage,
  onMessageChange,
  previewHtml,
  isLoadingPreview,
  onRequestPreview,
  placeholder = 'Add a personal message (optional)...'
}: EmailPreviewEditorProps) {
  return (
    <Tabs defaultValue="edit" className="w-full">
      <TabsList className="w-full grid grid-cols-2">
        <TabsTrigger value="edit" className="flex items-center gap-1.5">
          <Pencil className="w-3.5 h-3.5" />
          Edit
        </TabsTrigger>
        <TabsTrigger
          value="preview"
          className="flex items-center gap-1.5"
          onClick={onRequestPreview}
        >
          <Eye className="w-3.5 h-3.5" />
          Preview
        </TabsTrigger>
      </TabsList>

      <TabsContent value="edit" className="space-y-3">
        {subject !== undefined && onSubjectChange && (
          <div className="space-y-1.5">
            <Label htmlFor="email-subject" className="text-xs text-gray-500">
              Subject Line
            </Label>
            <Input
              id="email-subject"
              value={subject}
              onChange={(e) => onSubjectChange(e.target.value)}
              className="text-sm"
              style={{ fontSize: '16px' }}
            />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email-message" className="text-xs text-gray-500">
            Custom Message
          </Label>
          <textarea
            id="email-message"
            value={customMessage}
            onChange={(e) => onMessageChange(e.target.value)}
            placeholder={placeholder}
            rows={3}
            className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 resize-none"
            style={{ fontSize: '16px' }}
          />
          <p className="text-xs text-gray-400">
            Appears as a highlighted note after the greeting
          </p>
        </div>
      </TabsContent>

      <TabsContent value="preview">
        {isLoadingPreview ? (
          <div className="flex items-center justify-center py-12 bg-gray-50 rounded-lg border border-gray-200">
            <Loader2 className="w-5 h-5 animate-spin text-gray-400 mr-2" />
            <span className="text-gray-500 text-sm">Loading preview...</span>
          </div>
        ) : previewHtml ? (
          <div className="rounded-lg border border-gray-200 overflow-hidden">
            <iframe
              srcDoc={previewHtml}
              sandbox="allow-same-origin"
              className="w-full border-0"
              style={{ height: '350px' }}
              title="Email preview"
            />
          </div>
        ) : (
          <div className="flex items-center justify-center py-12 bg-gray-50 rounded-lg border border-gray-200">
            <span className="text-gray-500 text-sm">No preview available</span>
          </div>
        )}
      </TabsContent>
    </Tabs>
  )
}
