import { Heart } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import StarRating from './StarRating'
import VerifiedBadge from './VerifiedBadge'
import SpotsBadge from './SpotsBadge'

export default function TripCard({ trip, saved = false, onToggleSave }) {
    const [isSaved, setIsSaved] = useState(saved)

    const handleSave = (e) => {
        e.preventDefault()
        e.stopPropagation()
        setIsSaved(!isSaved)
        onToggleSave?.()
    }

    return (
        <div className="group bg-white rounded-3xl overflow-hidden border border-neutral-100 hover:shadow-xl hover:-translate-y-1 transition-all duration-300">
            {/* Image Section */}
            <div className="relative h-56 overflow-hidden">
                <Link to={`/trip/${trip.id}`} className="block h-full">
                    <img
                        src={trip.image}
                        alt={trip.destination}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                </Link>
                {/* Spots badge */}
                <div className="absolute top-3 left-3">
                    <SpotsBadge spotsLeft={trip.spotsLeft} total={trip.totalSpots} />
                </div>
                {/* Price badge */}
                <div className="absolute bottom-3 right-3 bg-white/95 backdrop-blur-sm px-3 py-1.5 rounded-full text-sm font-black text-navy-900 shadow-sm uppercase tracking-wider">
                    from ${trip.price?.toLocaleString() || '0'}
                </div>
                {/* Save button */}
                {onToggleSave && (
                    <button
                        onClick={handleSave}
                        className="absolute top-3 right-3 p-2.5 rounded-full bg-white/90 backdrop-blur-sm hover:bg-white transition-all shadow-sm border border-neutral-200"
                    >
                        <Heart
                            size={16}
                            className={isSaved ? 'fill-amber-400 text-amber-400' : 'text-neutral-400 hover:text-navy-900'}
                        />
                    </button>
                )}
                {/* Duration badge */}
                <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm px-3 py-1.5 rounded-full text-[10px] font-black text-navy-900 shadow-sm uppercase tracking-wider">
                    {trip.duration || '7 Days'}
                </div>
            </div>

            {/* Content Section */}
            <div className="p-5">
                <div className="flex items-start justify-between gap-3 mb-2">
                    <Link to={`/trip/${trip.id}`} className="no-underline flex-1">
                        <h3 className="text-base font-black text-navy-900 leading-snug hover:text-amber-600 transition-colors truncate">
                            {trip.title || 'Untitled Trip'}
                        </h3>
                    </Link>
                    <div className="text-right flex-shrink-0">
                        <p className="text-[10px] uppercase tracking-widest text-neutral-400 font-bold leading-tight">from</p>
                        <p className="text-lg font-black text-navy-900 mt-0.5">${trip.price?.toLocaleString() || '0'}</p>
                    </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs text-neutral-400 mb-5">
                    <MapPinIcon size={11} /> {trip.destination || 'Unknown Location'}
                </div>

                {/* Agent Row */}
                <div className="flex items-center justify-between pt-4 border-t border-neutral-50">
                    <div className="flex items-center gap-2.5">
                        <img
                            src={trip.agentAvatar || "https://ui-avatars.com/api/?name=" + (trip.agentName || "Agent")}
                            alt={trip.agentName || "Agent"}
                            className="w-7 h-7 rounded-full object-cover ring-2 ring-neutral-100 bg-neutral-50"
                        />
                        <div>
                            <p className="text-xs font-bold text-navy-900 flex items-center gap-1">
                                {trip.agentName || 'Roamly Agent'}
                                {trip.agentVerified && <VerifiedBadge size={12} />}
                            </p>
                            <div className="flex items-center gap-1 mt-0.5">
                                <StarIcon size={10} className="fill-amber-400 text-amber-400" />
                                <span className="text-[10px] font-bold text-neutral-400">{trip.agentRating || 'New'}</span>
                            </div>
                        </div>
                    </div>
                    <Link
                        to={`/trip/${trip.id}`}
                        className="w-8 h-8 rounded-full bg-neutral-50 hover:bg-navy-900 hover:text-white transition-all flex items-center justify-center text-navy-900 no-underline px-0 py-0"
                    >
                        <ArrowRightIcon size={12} />
                    </Link>
                </div>
            </div>
        </div>
    )
}

function MapPinIcon({ size, className }) {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"><circle cx="12" cy="10" r="3"/></path></svg>
}

function StarIcon({ size, className }) {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
}

function ArrowRightIcon({ size, className }) {
    return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
}
