import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { 
  ChevronLeft, ChevronRight, Plus, Clock, MapPin, 
  Calendar as CalendarIcon, MoreVertical, Repeat, Trash2, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { useWallet } from '@/lib/wallet-context';
import { apiRequest, queryClient } from '@/lib/queryClient';
import type { CalendarEvent } from '@shared/schema';
import type { CalendarView } from '@/lib/types';

const EVENT_COLORS = [
  'bg-blue-500',
  'bg-green-500',
  'bg-purple-500',
  'bg-red-500',
  'bg-orange-500',
  'bg-pink-500',
];

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function CalendarApp() {
  const { toast } = useToast();
  const { user } = useWallet();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [view, setView] = useState<CalendarView>('month');
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isNewEventOpen, setIsNewEventOpen] = useState(false);
  const [selectedColor, setSelectedColor] = useState(EVENT_COLORS[0]);
  const [newEvent, setNewEvent] = useState({
    title: '',
    startTime: '',
    endTime: '',
    location: '',
    description: '',
  });

  const { data: events = [], isLoading } = useQuery<CalendarEvent[]>({
    queryKey: ['/api/calendar', user?.id],
    enabled: !!user?.id,
  });

  const createMutation = useMutation({
    mutationFn: async (data: { userId: string; title: string; startTime: Date; endTime: Date; color?: string; location?: string; description?: string }) => {
      const res = await apiRequest('POST', '/api/calendar', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/calendar', user?.id] });
      setIsNewEventOpen(false);
      setNewEvent({ title: '', startTime: '', endTime: '', location: '', description: '' });
      toast({ title: 'Event created' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to create event', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('DELETE', `/api/calendar/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/calendar', user?.id] });
      toast({ title: 'Event deleted' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to delete event.', variant: 'destructive' });
    },
  });

  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDay = firstDay.getDay();
    
    const days: (number | null)[] = [];
    for (let i = 0; i < startingDay; i++) {
      days.push(null);
    }
    for (let i = 1; i <= daysInMonth; i++) {
      days.push(i);
    }
    return days;
  };

  const getEventsForDate = (day: number) => {
    const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
    return events.filter(event => {
      const eventDate = new Date(event.startTime);
      return eventDate.toDateString() === date.toDateString();
    });
  };

  const navigateMonth = (direction: 'prev' | 'next') => {
    setCurrentDate(prev => {
      const newDate = new Date(prev);
      if (direction === 'prev') {
        newDate.setMonth(newDate.getMonth() - 1);
      } else {
        newDate.setMonth(newDate.getMonth() + 1);
      }
      return newDate;
    });
  };

  const formatTime = (date: Date) => {
    return new Date(date).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  };

  const isToday = (day: number) => {
    const today = new Date();
    return day === today.getDate() && 
           currentDate.getMonth() === today.getMonth() && 
           currentDate.getFullYear() === today.getFullYear();
  };

  const handleCreateEvent = () => {
    if (!user?.id || !newEvent.title || !newEvent.startTime || !newEvent.endTime) return;
    createMutation.mutate({
      userId: user?.id,
      title: newEvent.title,
      startTime: new Date(newEvent.startTime),
      endTime: new Date(newEvent.endTime),
      color: selectedColor,
      location: newEvent.location || undefined,
      description: newEvent.description || undefined,
    });
  };

  const days = getDaysInMonth(currentDate);
  const today = new Date();
  const todayEvents = events.filter(e => new Date(e.startTime).toDateString() === today.toDateString());
  const upcomingEvents = events.filter(e => new Date(e.startTime) > today).slice(0, 5);


  return (
    <div className="flex h-full">
      <div className="flex-1 flex flex-col border-r border-border/50">
        <div className="p-4 flex items-center justify-between border-b border-border/50 flex-wrap gap-2">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Button 
                size="icon" 
                variant="ghost"
                onClick={() => navigateMonth('prev')}
                data-testid="button-prev-month"
              >
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <h2 className="text-lg font-semibold min-w-[180px] text-center">
                {MONTHS[currentDate.getMonth()]} {currentDate.getFullYear()}
              </h2>
              <Button 
                size="icon" 
                variant="ghost"
                onClick={() => navigateMonth('next')}
                data-testid="button-next-month"
              >
                <ChevronRight className="w-5 h-5" />
              </Button>
            </div>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => setCurrentDate(new Date())}
              data-testid="button-today"
            >
              Today
            </Button>
          </div>

          <div className="flex items-center gap-2">
            <Tabs value={view} onValueChange={(v) => setView(v as CalendarView)}>
              <TabsList>
                <TabsTrigger value="day" data-testid="tab-view-day">Day</TabsTrigger>
                <TabsTrigger value="week" data-testid="tab-view-week">Week</TabsTrigger>
                <TabsTrigger value="month" data-testid="tab-view-month">Month</TabsTrigger>
              </TabsList>
            </Tabs>

            <Dialog open={isNewEventOpen} onOpenChange={setIsNewEventOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2" data-testid="button-new-event">
                  <Plus className="w-4 h-4" />
                  New Event
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Event</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 pt-4">
                  <div className="space-y-2">
                    <Label>Title</Label>
                    <Input
                      placeholder="Event title"
                      value={newEvent.title}
                      onChange={(e) => setNewEvent(p => ({ ...p, title: e.target.value }))}
                      data-testid="input-event-title"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Start</Label>
                      <Input
                        type="datetime-local"
                        value={newEvent.startTime}
                        onChange={(e) => setNewEvent(p => ({ ...p, startTime: e.target.value }))}
                        data-testid="input-event-start"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>End</Label>
                      <Input
                        type="datetime-local"
                        value={newEvent.endTime}
                        onChange={(e) => setNewEvent(p => ({ ...p, endTime: e.target.value }))}
                        data-testid="input-event-end"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Location</Label>
                    <Input
                      placeholder="Add location"
                      value={newEvent.location}
                      onChange={(e) => setNewEvent(p => ({ ...p, location: e.target.value }))}
                      data-testid="input-event-location"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Description</Label>
                    <Textarea
                      placeholder="Add description"
                      value={newEvent.description}
                      onChange={(e) => setNewEvent(p => ({ ...p, description: e.target.value }))}
                      data-testid="input-event-description"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Color</Label>
                    <div className="flex gap-2">
                      {EVENT_COLORS.map((color, i) => (
                        <button
                          key={i}
                          onClick={() => setSelectedColor(color)}
                          className={`w-8 h-8 rounded-full ${color} transition-all ${selectedColor === color ? 'ring-2 ring-offset-2 ring-primary' : ''}`}
                          data-testid={`button-color-${i}`}
                        />
                      ))}
                    </div>
                  </div>
                  <Button
                    className="w-full"
                    onClick={handleCreateEvent}
                    disabled={!newEvent.title || !newEvent.startTime || !newEvent.endTime || createMutation.isPending}
                    data-testid="button-create-event"
                  >
                    {createMutation.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                    Create Event
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        </div>

        <div className="flex-1 p-4 overflow-auto">
          <div className="grid grid-cols-7 gap-1 mb-2">
            {DAYS.map(day => (
              <div key={day} className="text-center text-sm font-medium text-muted-foreground py-2">
                {day}
              </div>
            ))}
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="grid grid-cols-7 gap-1">
              {days.map((day, index) => {
                const dayEvents = day ? getEventsForDate(day) : [];
                const todayHighlight = day ? isToday(day) : false;
                
                return (
                  <div
                    key={index}
                    className={`min-h-[100px] p-2 rounded-lg border border-transparent transition-colors ${
                      day ? 'hover-elevate cursor-pointer' : ''
                    } ${todayHighlight ? 'bg-primary/10 border-primary/30' : ''}`}
                    onClick={() => day && setSelectedDate(new Date(currentDate.getFullYear(), currentDate.getMonth(), day))}
                    data-testid={day ? `calendar-day-${day}` : undefined}
                  >
                    {day && (
                      <>
                        <span className={`inline-flex items-center justify-center w-7 h-7 text-sm rounded-full ${
                          todayHighlight ? 'bg-primary text-primary-foreground font-bold' : ''
                        }`}>
                          {day}
                        </span>
                        <div className="mt-1 space-y-1">
                          {dayEvents.slice(0, 2).map(event => (
                            <div
                              key={event.id}
                              className={`text-xs px-1.5 py-0.5 rounded truncate text-white ${event.color || 'bg-blue-500'}`}
                            >
                              {event.title}
                            </div>
                          ))}
                          {dayEvents.length > 2 && (
                            <div className="text-xs text-muted-foreground px-1.5">
                              +{dayEvents.length - 2} more
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="w-80 flex flex-col">
        <div className="p-4 border-b border-border/50">
          <h3 className="font-semibold flex items-center gap-2">
            <CalendarIcon className="w-4 h-4" />
            Today
          </h3>
        </div>
        
        <ScrollArea className="flex-1 p-4">
          <div className="space-y-3">
            {todayEvents.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No events today
              </p>
            ) : (
              todayEvents.map(event => (
                <Card key={event.id} className="hover-elevate" data-testid={`event-card-${event.id}`}>
                  <CardContent className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-3 flex-1 min-w-0">
                        <div className={`w-1 h-12 rounded-full ${event.color || 'bg-blue-500'}`} />
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium truncate">{event.title}</h4>
                          {!event.allDay && (
                            <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                              <Clock className="w-3 h-3" />
                              {formatTime(event.startTime)} - {formatTime(event.endTime)}
                            </p>
                          )}
                          {event.location && (
                            <p className="text-sm text-muted-foreground flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {event.location}
                            </p>
                          )}
                          {event.recurring && (
                            <Badge variant="secondary" className="mt-2 text-xs">
                              <Repeat className="w-3 h-3 mr-1" />
                              {event.recurring}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button size="icon" variant="ghost" className="shrink-0">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem className="text-destructive" onClick={() => deleteMutation.mutate(event.id)}>
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>

          <div className="mt-6">
            <h4 className="text-sm font-medium text-muted-foreground mb-3">Upcoming</h4>
            <div className="space-y-2">
              {upcomingEvents.map(event => (
                <div 
                  key={event.id} 
                  className="flex items-center gap-3 p-2 rounded-lg hover-elevate"
                  data-testid={`upcoming-event-${event.id}`}
                >
                  <div className={`w-2 h-2 rounded-full ${event.color || 'bg-blue-500'}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{event.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(event.startTime).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
