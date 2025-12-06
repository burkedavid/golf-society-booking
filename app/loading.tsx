export default function Loading() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-green-800 to-emerald-700 flex items-center justify-center">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-white border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-white text-lg font-medium">Loading...</p>
      </div>
    </div>
  )
}
