'use client'

import { useState } from 'react'
import Image from 'next/image'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Copy, CheckCircle, X, PoundSterling, Building2 } from 'lucide-react'

interface BankTransferModalProps {
  isOpen: boolean
  onClose: () => void
  amount: number
  bookingReference: string
  memberName: string
}

export function BankTransferModal({ isOpen, onClose, amount, bookingReference, memberName }: BankTransferModalProps) {
  const [copied, setCopied] = useState<string | null>(null)

  // Bank details (placeholder values - to be updated)
  const bankDetails = {
    accountName: 'Irish Golf Society Scotland',
    sortCode: 'IGSS Sort Code',
    accountNumber: 'IGSS Account',
    reference: bookingReference
  }

  const copyToClipboard = async (text: string, type: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(type)
      setTimeout(() => setCopied(null), 2000)
    } catch (err) {
      console.error('Failed to copy:', err)
    }
  }

  const handleClose = (e?: React.MouseEvent | React.TouchEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }
    onClose()
  }

  const handleBackdropClick = (e: React.MouseEvent | React.TouchEvent) => {
    if (e.target === e.currentTarget) {
      handleClose(e)
    }
  }

  if (!isOpen) return null

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-50 touch-none"
        onClick={handleBackdropClick}
        onTouchEnd={handleBackdropClick}
      />

      {/* Modal - Bottom Sheet on Mobile, Centered on Desktop */}
      <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 pointer-events-none">
        <Card
          data-testid="bank-transfer-modal"
          className="w-full max-w-lg shadow-2xl bg-white max-h-[95vh] overflow-y-auto rounded-t-2xl sm:rounded-lg animate-slide-up sm:animate-none pointer-events-auto"
          onClick={(e) => e.stopPropagation()}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          <CardHeader className="bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-t-lg relative p-3 sm:p-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center space-x-2 sm:space-x-3 flex-1 min-w-0">
                <div className="flex-shrink-0">
                  <Image
                    src="/image-640x886.png"
                    alt="Irish Golf Society Scotland Logo"
                    width={35}
                    height={48}
                    className="sm:w-[40px] sm:h-[55px] rounded-lg shadow-md"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <CardTitle className="text-base sm:text-lg">Booking Confirmed!</CardTitle>
                  <CardDescription className="text-green-100 text-xs sm:text-sm">
                    Complete payment via bank transfer
                  </CardDescription>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClose}
                onTouchEnd={(e) => {
                  e.preventDefault()
                  handleClose(e)
                }}
                className="text-white hover:bg-green-700 ml-2 flex-shrink-0 h-8 w-8 p-0 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
          </CardHeader>
          
          <CardContent className="p-3 sm:p-4 space-y-2 sm:space-y-3">
            {/* Success Message */}
            <div className="bg-green-50 border border-green-200 rounded-lg p-2 sm:p-3">
              <div className="flex items-start">
                <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-green-600 mt-0.5 flex-shrink-0" />
                <div className="ml-2 min-w-0">
                  <p className="text-xs sm:text-sm text-green-700">
                    Thank you {memberName}! Your booking is confirmed. Please complete payment using the details below.
                  </p>
                </div>
              </div>
            </div>

            {/* Payment Amount */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-center">
              <div className="flex items-center justify-center mb-1">
                <PoundSterling className="w-4 h-4 sm:w-5 sm:h-5 text-blue-600 mr-1" />
                <span className="text-xs sm:text-sm font-medium text-blue-800">Amount</span>
              </div>
              <div className="text-xl sm:text-2xl font-bold text-blue-900">£{amount.toFixed(2)}</div>
            </div>

            {/* Bank Details */}
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-2 sm:p-3">
              <div className="flex items-center mb-2">
                <Building2 className="w-4 h-4 text-gray-600 mr-1.5 flex-shrink-0" />
                <h3 className="font-semibold text-gray-900 text-xs sm:text-sm">Bank Details</h3>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <span className="font-medium text-gray-700 text-xs">Account Name:</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="font-mono text-gray-900 text-xs">{bankDetails.accountName}</span>
                    <Button
                      onClick={() => copyToClipboard(bankDetails.accountName, 'accountName')}
                      variant="outline"
                      size="sm"
                      className="h-5 w-5 p-0 flex-shrink-0"
                    >
                      {copied === 'accountName' ? (
                        <CheckCircle className="w-3 h-3 text-green-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <span className="font-medium text-gray-700 text-xs">Sort Code:</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="font-mono text-gray-900 text-xs">{bankDetails.sortCode}</span>
                    <Button
                      onClick={() => copyToClipboard(bankDetails.sortCode, 'sortCode')}
                      variant="outline"
                      size="sm"
                      className="h-5 w-5 p-0 flex-shrink-0"
                    >
                      {copied === 'sortCode' ? (
                        <CheckCircle className="w-3 h-3 text-green-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="flex justify-between items-center">
                  <span className="font-medium text-gray-700 text-xs">Account:</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="font-mono text-gray-900 text-xs">{bankDetails.accountNumber}</span>
                    <Button
                      onClick={() => copyToClipboard(bankDetails.accountNumber, 'accountNumber')}
                      variant="outline"
                      size="sm"
                      className="h-5 w-5 p-0 flex-shrink-0"
                    >
                      {copied === 'accountNumber' ? (
                        <CheckCircle className="w-3 h-3 text-green-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </Button>
                  </div>
                </div>

                <div className="flex justify-between items-center border-t pt-1.5">
                  <span className="font-medium text-gray-700 text-xs">Reference:</span>
                  <div className="flex items-center space-x-1.5">
                    <span className="font-mono text-gray-900 bg-yellow-100 px-1.5 py-0.5 rounded text-xs">
                      {bankDetails.reference}
                    </span>
                    <Button
                      onClick={() => copyToClipboard(bankDetails.reference, 'reference')}
                      variant="outline"
                      size="sm"
                      className="h-5 w-5 p-0 flex-shrink-0"
                    >
                      {copied === 'reference' ? (
                        <CheckCircle className="w-3 h-3 text-green-600" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </div>

            {/* Important Notes */}
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-2">
              <div className="text-xs text-yellow-700 space-y-0.5">
                <p>• Use the exact reference number above</p>
                <p>• Payment due within 24 hours</p>
                <p>• Contact the Club Secretary if you require bank details</p>
                <p>• Close this dialog using the × button above</p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2 pt-1">
              <Button
                onClick={(e) => {
                  e.stopPropagation()
                  copyToClipboard(`Account: ${bankDetails.accountName}\nSort Code: ${bankDetails.sortCode}\nAccount Number: ${bankDetails.accountNumber}\nReference: ${bankDetails.reference}\nAmount: £${amount.toFixed(2)}`, 'all')
                }}
                variant="outline"
                className="w-full py-2.5 sm:py-3 text-sm sm:text-base touch-manipulation"
              >
                {copied === 'all' ? (
                  <>
                    <CheckCircle className="w-4 h-4 mr-2" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 mr-2" />
                    Copy All
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </>
  )
} 