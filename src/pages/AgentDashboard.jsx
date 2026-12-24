import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
    Users,
    Map as MapIcon,
    Star,
    DollarSign,
    TrendingUp,
    Calendar,
    MessageSquare,
    MoreVertical,
    Plus,
    Loader2
} from 'lucide-react'
import AgentNavbar from '../components/AgentNavbar'
import { supabase } from '../supabase'
import { useAuth } from '../context/AuthContext'

const AgentDashboard = () => {
    const { currentUser, userProfile } = useAuth();
    const navigate = useNavigate();

    // Travelers belong on the traveler dashboard, not here
    useEffect(() => {
        if (userProfile && userProfile.role !== 'agent') navigate('/dashboard', { replace: true });
    }, [userProfile, navigate]);
    const [trips, setTrips] = useState([]);
    const [pendingRequests, setPendingRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [processingRequest, setProcessingRequest] = useState(null);
    const [stats, setStats] = useState({
        totalTrips: 0,
        activeTravellers: 0,
        totalRevenue: 0,
        averageRating: 4.8
    });

    useEffect(() => {
        if (!currentUser) return;

        const fetchTrips = async () => {
            const { data, error } = await supabase
                .from('trips')
                .select('*')
                .eq('agent_id', currentUser.uid);
            if (!error && data) {
                setTrips(data);
                const totalTrips = data.length;
                let activeTravellers = 0;
                let totalRevenue = 0;
                data.forEach(trip => {
                    activeTravellers += (trip.spots_filled || 0);
                    totalRevenue += ((trip.spots_filled || 0) * (trip.price || 0));
                });
                setStats(prev => ({ ...prev, totalTrips, activeTravellers, totalRevenue }));
            }
        };

        const fetchRequests = async () => {
            const { data, error } = await supabase
                .from('bookings')
                .select('*')
                .eq('status', 'PENDING');
            if (!error && data) {
                setPendingRequests(data);
                setLoading(false);
            }
        };

        fetchTrips();
        fetchRequests();

        const tripsChannel = supabase
            .channel('agent-trips')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'trips', filter: `agent_id=eq.${currentUser.uid}` },
                () => fetchTrips()
            )
            .subscribe();

        const requestsChannel = supabase
            .channel('pending-bookings')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'bookings', filter: `status=eq.PENDING` },
                () => fetchRequests()
            )
            .subscribe();

        return () => {
            supabase.removeChannel(tripsChannel);
            supabase.removeChannel(requestsChannel);
        };
    }, [currentUser]);

    const handleUpdateRequestStatus = async (requestId, tripId, newStatus, guests) => {
        try {
            setProcessingRequest(requestId);

            const { error: bookingError } = await supabase
                .from('bookings')
                .update({ status: newStatus })
                .eq('id', requestId);
            if (bookingError) throw bookingError;

            if (newStatus === 'CONFIRMED') {
                const { data: tripData, error: tripError } = await supabase
                    .from('trips')
                    .select('spots_filled')
                    .eq('id', tripId)
                    .single();
                if (!tripError && tripData) {
                    await supabase
                        .from('trips')
                        .update({ spots_filled: (tripData.spots_filled || 0) + (guests || 1) })
                        .eq('id', tripId);
                }
            }
        } catch (error) {
            console.error(`Error updating request to ${newStatus}:`, error);
            alert(`Failed to update request: ${error.message}`);
        } finally {
            setProcessingRequest(null);
        }
    };

    const agentPendingRequests = pendingRequests.filter(req => trips.some(t => t.id === req.tripId));

    if (loading) {
        return (
            <div className="min-h-screen bg-neutral-50 flex items-center justify-center">
                <Loader2 className="animate-spin text-amber-500" size={48} />
            </div>
        );
    }

    return (
        <>
            <AgentNavbar />
            <div className="pt-24 pb-16 min-h-screen bg-neutral-50">
                <div className="container mx-auto px-4 max-w-7xl">

                    {/* Header Section */}
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
                        <div>
                            <h1 className="text-3xl font-black font-heading text-navy-900 tracking-tight">Agent Dashboard</h1>
                            <p className="text-text-secondary mt-2">Welcome back! Here's an overview of your trips.</p>
                        </div>
                        <Link to="/agent/trip-builder" className="flex items-center gap-2 px-6 py-3 rounded-3xl bg-navy-900 hover:bg-navy-800 text-white text-sm font-black shadow-lg shadow-navy-900/10 active:scale-[0.98] transition-all no-underline">
                            <Plus size={20} />
                            Create New Trip
                        </Link>
                    </div>

                    {/* Stats Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-10">
                        <StatCard
                            icon={<MapIcon className="text-white" size={24} />}
                            label="Total Trips"
                            value={stats.totalTrips}
                            trend="Active listings"
                            bgColor="bg-navy-900"
                        />
                        <StatCard
                            icon={<Users className="text-white" size={24} />}
                            label="Active Travellers"
                            value={stats.activeTravellers}
                            trend="Total booked"
                            bgColor="bg-amber-500"
                        />
                        <StatCard
                            icon={<DollarSign className="text-white" size={24} />}
                            label="Total Revenue"
                            value={`$${stats.totalRevenue.toLocaleString()}`}
                            trend="Expected revenue"
                            bgColor="bg-amber-500"
                        />
                        <StatCard
                            icon={<Star className="text-white" size={24} />}
                            label="Average Rating"
                            value={stats.averageRating}
                            trend="Based on reviews"
                            bgColor="bg-navy-900"
                        />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">

                        {/* Active Trips */}
                        <div className="lg:col-span-2">
                            <div className="bg-white rounded-3xl shadow-lg shadow-navy-900/10 border border-neutral-100 overflow-hidden">
                                <div className="p-8 border-b border-neutral-100 flex justify-between items-center">
                                    <h2 className="text-2xl font-black font-heading text-navy-900">Active Trips</h2>
                                    <button className="text-amber-600 font-bold text-sm hover:text-amber-700 transition-colors no-underline">View All</button>
                                </div>
                                <div className="overflow-x-auto p-4">
                                    <table className="w-full text-sm">
                                        <thead className="bg-neutral-50 text-text-secondary text-xs font-bold text-left uppercase tracking-wider">
                                            <tr>
                                                <th className="py-5 px-6 font-normal">Trip Name</th>
                                                <th className="py-5 px-6 font-normal">Status</th>
                                                <th className="py-5 px-6 font-normal">Spots Filled</th>
                                                <th className="py-5 px-6 font-normal">Price</th>
                                                <th className="py-5 px-6 font-normal"></th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-neutral-100">
                                            {trips.length === 0 ? (
                                                <tr>
                                                    <td colSpan="5" className="py-20 text-center text-text-secondary">
                                                        <MapIcon size={32} className="mx-auto text-neutral-200 mb-4" />
                                                        <p className="font-bold text-navy-900 mb-2">No active trips found.</p>
                                                        <p className="text-xs">Create one to get started!</p>
                                                    </td>
                                                </tr>
                                            ) : trips.map((trip) => {
                                                const filled = trip.spots_filled || 0;
                                                const total = trip.total_spots || 10;
                                                const isFull = filled >= total;
                                                const status = isFull ? 'Full' : (filled > 0 ? 'Enrolling' : 'Upcoming');

                                                return (
                                                    <tr key={trip.id} className="hover:bg-amber-50/50 transition-colors border-b border-neutral-50 last:border-0">
                                                        <td className="py-6 px-6">
                                                            <Link to={`/trip/${trip.id}`} className="font-bold text-navy-900 hover:text-amber-600 transition-colors">{trip.title}</Link>
                                                            <p className="text-text-secondary text-xs mt-1">{trip.duration}</p>
                                                        </td>
                                                        <td className="py-6 px-6">
                                                            <span className={`px-3 py-1.5 rounded-full text-[10px] font-black
                                                            ${status === 'Enrolling' || status === 'Upcoming' ? 'bg-amber-100 text-amber-700' : ''}
                                                            ${status === 'Full' ? 'bg-navy-100 text-navy-700' : ''}
                                                          `}>
                                                                {status}
                                                            </span>
                                                        </td>
                                                        <td className="py-6 px-6">
                                                            <div className="flex items-center gap-2">
                                                                <div className="w-full bg-neutral-100 rounded-full h-1.5 max-w-[80px]">
                                                                    <div
                                                                        className="bg-amber-500 rounded-full h-1.5"
                                                                        style={{ width: `${(filled / total) * 100}%` }}
                                                                    ></div>
                                                                </div>
                                                                <span className="text-text-secondary text-xs font-bold">{filled}/{total}</span>
                                                            </div>
                                                        </td>
                                                        <td className="py-6 px-6 font-bold text-navy-900">
                                                            ${(trip.price || 0).toLocaleString()}
                                                        </td>
                                                        <td className="py-6 px-6 text-right">
                                                            <button className="text-text-secondary hover:text-navy-900 transition-colors">
                                                                <MoreVertical size={18} />
                                                            </button>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* Sidebar / Pending Requests */}
                        <div className="space-y-6">
                            <div className="bg-white rounded-3xl shadow-lg shadow-navy-900/10 border border-neutral-100 p-8">
                                <div className="flex justify-between items-center mb-8">
                                    <h2 className="text-xl font-black font-heading text-navy-900">Pending Requests</h2>
                                    <span className="bg-navy-100 text-navy-700 text-[10px] font-black px-2.5 py-1 rounded-full">
                                        {agentPendingRequests.length}
                                    </span>
                                </div>
                                <div className="space-y-4">
                                    {agentPendingRequests.length === 0 ? (
                                        <div className="text-center py-10 text-text-secondary bg-neutral-50 rounded-2xl border border-neutral-100 border-dashed">
                                            <Users size={32} className="mx-auto text-neutral-200 mb-4" />
                                            <p className="font-bold text-navy-900 mb-2">No pending booking requests.</p>
                                            <p className="text-xs">Your travellers will appear here when they book.</p>
                                        </div>
                                    ) : (
                                        agentPendingRequests.map((request) => {
                                            const tripName = trips.find(t => t.id === request.tripId)?.title || 'Unknown Trip';
                                            const timeAgo = request.created_at
                                                ? new Date(request.created_at).toLocaleDateString()
                                                : 'Recently';

                                            return (
                                                <div key={request.id} className="flex items-start gap-4 p-6 rounded-2xl border border-neutral-100 hover:border-amber-200/50 transition-colors bg-neutral-50/30">
                                                    <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center flex-shrink-0">
                                                        <Users size={16} className="text-text-secondary" />
                                                    </div>
                                                    <div className="flex-1">
                                                        <div className="flex justify-between items-start">
                                                            <p className="font-bold text-navy-900">{request.user_name || 'Traveller'}</p>
                                                            <span className="text-[10px] font-bold text-text-secondary">{timeAgo}</span>
                                                        </div>
                                                        <p className="text-xs font-bold text-text-secondary mt-1 max-w-[140px] truncate" title={tripName}>req. {tripName}</p>
                                                        <div className="flex items-center justify-between mt-4">
                                                            <span className="text-xs font-bold text-navy-700 bg-neutral-100 px-2 py-1 rounded-md">
                                                                {request.guests || 1} Guest(s)
                                                            </span>
                                                            <div className="flex gap-2">
                                                                <button
                                                                    onClick={() => handleUpdateRequestStatus(request.id, request.trip_id, 'CONFIRMED', request.guests)}
                                                                    disabled={processingRequest === request.id}
                                                                    className="text-[10px] px-2.5 py-1 font-bold text-amber-700 bg-amber-100 rounded-md hover:bg-amber-200 transition-colors disabled:opacity-50"
                                                                >
                                                                    {processingRequest === request.id ? '...' : 'Accept'}
                                                                </button>
                                                                <button
                                                                    onClick={() => handleUpdateRequestStatus(request.id, request.trip_id, 'DECLINED', request.guests)}
                                                                    disabled={processingRequest === request.id}
                                                                    className="text-[10px] px-2.5 py-1 font-bold text-navy-700 bg-navy-100 rounded-md hover:bg-navy-200 transition-colors disabled:opacity-50"
                                                                >
                                                                    {processingRequest === request.id ? '...' : 'Decline'}
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })
                                    )}
                                </div>
                                {agentPendingRequests.length > 0 && (
                                    <button className="w-full mt-8 text-sm font-bold text-navy-900 hover:text-amber-600 transition-colors no-underline">
                                        View All Requests <ArrowRight size={14} />
                                    </button>
                                )}
                            </div>

                            <div className="bg-navy-900 text-white rounded-3xl shadow-lg shadow-navy-900/20 p-8 relative overflow-hidden">
                                <div className="relative z-10">
                                    <h3 className="font-black font-heading text-lg mb-2">Grow Your Business</h3>
                                    <p className="text-white/80 text-sm mb-6">Learn how to optimize your trip listings to attract more travellers.</p>
                                    <button className="bg-white text-navy-900 font-bold text-sm px-4 py-2 rounded-full hover:bg-neutral-100 transition-colors">
                                        Read Guide
                                    </button>
                                </div>
                                <div className="absolute -bottom-6 -right-6 w-32 h-32 bg-white/10 rounded-full blur-2xl"></div>
                                <div className="absolute top-4 -right-2 w-16 h-16 bg-amber-400/20 rounded-full blur-xl"></div>
                            </div>
                        </div>

                    </div>
                </div>
            </div>
        </>
    )
}

const StatCard = ({ icon, label, value, trend, bgColor }) => (
    <div className="bg-white rounded-3xl shadow-lg shadow-navy-900/10 border border-neutral-100 p-6 flex items-start gap-4">
        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${bgColor}`}>
            {icon}
        </div>
        <div>
            <p className="text-[10px] font-black text-text-secondary uppercase tracking-widest mb-1">{label}</p>
            <h3 className="text-2xl font-black text-navy-900">{value}</h3>
            <p className="text-xs font-bold text-text-muted mt-1 flex items-center gap-1">
                <TrendingUp size={12} />
                {trend}
            </p>
        </div>
    </div>
)

function ArrowRight({ size = 14, className = '' }) {
    return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
        </svg>
    )
}

export default AgentDashboard
