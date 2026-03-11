'use client'

import { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Send, RotateCcw, XCircle, Loader2, Mail, Clock, CheckCircle2, AlertCircle } from 'lucide-react'
import { useToast } from '@/components/ui/use-toast'
import { formatDistanceToNow } from 'date-fns'

interface Invite {
  id: string
  email: string
  name: string | null
  status: string
  expiresAt: string
  usedAt: string | null
  resentAt: string | null
  resentCount: number
  createdAt: string
  createdByAdminId: string | null
}

export function AdminInvitesClient() {
  const [invites, setInvites] = useState<Invite[]>([])
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const { toast } = useToast()

  const fetchInvites = async () => {
    try {
      const response = await fetch('/api/admin/invites')
      if (response.ok) {
        const data = await response.json()
        setInvites(data.invites)
      }
    } catch (error) {
      console.error('Failed to fetch invites:', error)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchInvites()
  }, [])

  const handleResend = async (id: string) => {
    setActionLoading(id)
    try {
      const response = await fetch(`/api/admin/invites/${id}/resend`, { method: 'POST' })
      if (response.ok) {
        toast({ title: 'Invite resent', description: 'A new invitation email has been sent' })
        fetchInvites()
      } else {
        const data = await response.json()
        toast({ title: 'Error', description: data.error, variant: 'destructive' })
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to resend invite', variant: 'destructive' })
    } finally {
      setActionLoading(null)
    }
  }

  const handleRevoke = async (id: string) => {
    setActionLoading(id)
    try {
      const response = await fetch(`/api/admin/invites/${id}`, { method: 'DELETE' })
      if (response.ok) {
        toast({ title: 'Invite revoked', description: 'The invitation has been revoked' })
        fetchInvites()
      } else {
        const data = await response.json()
        toast({ title: 'Error', description: data.error, variant: 'destructive' })
      }
    } catch {
      toast({ title: 'Error', description: 'Failed to revoke invite', variant: 'destructive' })
    } finally {
      setActionLoading(null)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 border border-yellow-200 whitespace-nowrap">
            <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-pulse"></span>
            Pending
          </span>
        )
      case 'used':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800 border border-green-200 whitespace-nowrap">
            <CheckCircle2 className="w-3 h-3" />
            Used
          </span>
        )
      case 'expired':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600 border border-gray-200 whitespace-nowrap">
            <Clock className="w-3 h-3" />
            Expired
          </span>
        )
      case 'revoked':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 border border-red-200 whitespace-nowrap">
            <XCircle className="w-3 h-3" />
            Revoked
          </span>
        )
      default:
        return null
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-green-600" />
      </div>
    )
  }

  if (invites.length === 0) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Mail className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-1">No invites yet</h3>
          <p className="text-gray-500 text-sm">
            Use the &quot;Invite&quot; button on the Members page to send an invitation.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-3">
      {invites.map((invite) => (
        <Card key={invite.id} className="overflow-hidden">
          <CardContent className="p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-gray-900 truncate">{invite.email}</span>
                  {getStatusBadge(invite.status)}
                </div>
                {invite.name && (
                  <p className="text-sm text-gray-600 mt-0.5">{invite.name}</p>
                )}
                <div className="flex items-center gap-x-3 gap-y-0.5 mt-1 text-xs text-gray-500 flex-wrap">
                  <span>Sent {formatDistanceToNow(new Date(invite.createdAt), { addSuffix: true })}</span>
                  {invite.status === 'pending' && (
                    <span>Expires {formatDistanceToNow(new Date(invite.expiresAt), { addSuffix: true })}</span>
                  )}
                  {invite.resentCount > 0 && (
                    <span>Resent {invite.resentCount}x</span>
                  )}
                  {invite.usedAt && (
                    <span>Used {formatDistanceToNow(new Date(invite.usedAt), { addSuffix: true })}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                {(invite.status === 'pending' || invite.status === 'expired') && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleResend(invite.id)}
                    disabled={actionLoading === invite.id}
                    className="h-8"
                  >
                    {actionLoading === invite.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <RotateCcw className="w-3.5 h-3.5 mr-1" />
                        Resend
                      </>
                    )}
                  </Button>
                )}
                {invite.status === 'pending' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleRevoke(invite.id)}
                    disabled={actionLoading === invite.id}
                    className="h-8 text-red-600 hover:text-red-700 hover:bg-red-50 border-red-200"
                  >
                    {actionLoading === invite.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <>
                        <XCircle className="w-3.5 h-3.5 mr-1" />
                        Revoke
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
