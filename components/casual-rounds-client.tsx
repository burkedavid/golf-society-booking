'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { CasualRoundWizard } from '@/components/casual-round-wizard'
import { Plus, Swords, Target, Trash2, ChevronRight, Loader2, UsersRound, ClipboardList } from 'lucide-react'
import { formatLabel } from '@/lib/casual-scoring'

interface CasualRoundSummary {
  id: string
  format: string
  allowance: number
  status: string
  courseName: string
  teeName: string
  holeCount: number
  playedAt: string
  completedAt: string | null
  resultSummary: string | null
  playerNames: string[]
  teamNames: string[] | null
}

export function CasualRoundsClient() {
  const router = useRouter()
  const [rounds, setRounds] = useState<CasualRoundSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [showWizard, setShowWizard] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<CasualRoundSummary | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchRounds = useCallback(async () => {
    try {
      const res = await fetch('/api/casual-rounds')
      if (res.ok) {
        const data = await res.json()
        setRounds(data.rounds)
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchRounds()
  }, [fetchRounds])

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await fetch(`/api/casual-rounds/${deleteTarget.id}`, { method: 'DELETE' })
      if (res.ok) {
        setRounds(prev => prev.filter(r => r.id !== deleteTarget.id))
      }
    } finally {
      setDeleting(false)
      setDeleteTarget(null)
    }
  }

  if (showWizard) {
    return <CasualRoundWizard onCancel={() => setShowWizard(false)} />
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Your Rounds</h2>
          <p className="text-sm text-gray-500">On your own or against anyone — points or medal</p>
        </div>
        <Button
          onClick={() => setShowWizard(true)}
          className="bg-green-600 hover:bg-green-700 h-11"
        >
          <Plus className="w-5 h-5 mr-1" />
          New Round
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-green-600" />
        </div>
      ) : rounds.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Target className="w-12 h-12 mx-auto text-gray-300 mb-3" />
            <p className="text-gray-600 font-medium">No casual rounds yet</p>
            <p className="text-sm text-gray-500 mt-1">
              Start a round to score a friendly game against players outside the society
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {rounds.map(round => (
            <Card
              key={round.id}
              className="cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => router.push(`/casual-rounds/${round.id}`)}
            >
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${
                    round.format === 'matchplay' || round.format === 'fourball_matchplay' ? 'bg-purple-100' : 'bg-green-100'
                  }`}>
                    {round.format.startsWith('fourball')
                      ? <UsersRound className={`w-5 h-5 ${round.format === 'fourball_matchplay' ? 'text-purple-600' : 'text-green-600'}`} />
                      : round.format === 'matchplay'
                        ? <Swords className="w-5 h-5 text-purple-600" />
                        : round.format === 'strokeplay'
                          ? <ClipboardList className="w-5 h-5 text-green-600" />
                          : <Target className="w-5 h-5 text-green-600" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-gray-900 truncate">{round.courseName}</span>
                      <span className="text-xs text-gray-500 whitespace-nowrap">
                        {round.teeName} · {round.holeCount} holes
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 truncate">
                      {round.teamNames ? round.teamNames.join(' v ') : round.playerNames.join(' · ')}
                    </p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium whitespace-nowrap ${
                        round.format === 'matchplay' || round.format === 'fourball_matchplay'
                          ? 'bg-purple-100 text-purple-800 border border-purple-200'
                          : 'bg-green-100 text-green-800 border border-green-200'
                      }`}>
                        {formatLabel(round.format, round.allowance, 'short')}
                      </span>
                      {round.playerNames.length === 1 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200 whitespace-nowrap">
                          Solo
                        </span>
                      )}
                      {round.status === 'completed' && round.resultSummary ? (
                        <span className="text-xs font-medium text-gray-700">{round.resultSummary}</span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 border border-amber-200 whitespace-nowrap">
                          <span className="w-1.5 h-1.5 bg-amber-500 rounded-full animate-pulse"></span>
                          In progress
                        </span>
                      )}
                      <span className="text-xs text-gray-400 whitespace-nowrap">
                        {new Date(round.playedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="w-9 h-9 text-gray-400 hover:text-red-600"
                      onClick={(e) => {
                        e.stopPropagation()
                        setDeleteTarget(round)
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                    <ChevronRight className="w-5 h-5 text-gray-300" />
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this round?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.courseName} · {deleteTarget?.playerNames.join(' vs ')}. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
