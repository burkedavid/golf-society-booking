'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Mail, Send, Loader2 } from 'lucide-react'
import { useToast } from '@/components/ui/use-toast'

interface SubscriptionEmailButtonProps {
  memberId: string
  memberName: string
  memberEmail: string
}

export function SubscriptionEmailButton({ memberId, memberName, memberEmail }: SubscriptionEmailButtonProps) {
  const [isSending, setIsSending] = useState(false)
  const { toast } = useToast()

  const sendEmail = async (emailType: 'welcome' | 'reminder' | 'final') => {
    setIsSending(true)

    try {
      const response = await fetch(`/api/admin/members/${memberId}/send-subscription-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ emailType }),
      })

      const data = await response.json()

      if (response.ok) {
        toast({
          title: 'Email sent',
          description: `${emailType.charAt(0).toUpperCase() + emailType.slice(1)} email sent to ${memberName}`,
        })
      } else {
        toast({
          title: 'Failed to send email',
          description: data.error || 'An error occurred',
          variant: 'destructive',
        })
      }
    } catch (error) {
      console.error('Error sending email:', error)
      toast({
        title: 'Error',
        description: 'Failed to send email. Please try again.',
        variant: 'destructive',
      })
    } finally {
      setIsSending(false)
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-8 p-0"
          disabled={isSending}
          title={`Send subscription email to ${memberName}`}
        >
          {isSending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Mail className="h-4 w-4 text-blue-600" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem
          onClick={() => sendEmail('welcome')}
          className="cursor-pointer"
        >
          <Send className="mr-2 h-4 w-4 text-green-600" />
          <div>
            <div className="font-medium">Welcome Email</div>
            <div className="text-xs text-gray-500">Early bird pricing info</div>
          </div>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => sendEmail('reminder')}
          className="cursor-pointer"
        >
          <Send className="mr-2 h-4 w-4 text-amber-600" />
          <div>
            <div className="font-medium">Reminder Email</div>
            <div className="text-xs text-gray-500">Deadline approaching</div>
          </div>
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() => sendEmail('final')}
          className="cursor-pointer"
        >
          <Send className="mr-2 h-4 w-4 text-red-600" />
          <div>
            <div className="font-medium">Final Notice</div>
            <div className="text-xs text-gray-500">Payment outstanding</div>
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
