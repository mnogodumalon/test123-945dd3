import { useEffect, useState } from 'react';
import { LivingAppsService } from '@/services/livingAppsService';
import type { Workouts, Ernaehrung, Koerperdaten, Ziele } from '@/types/app';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Target,
  Flame,
  Dumbbell,
  Calendar,
  Plus,
  Check
} from 'lucide-react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { format, subDays, parseISO, startOfWeek, endOfWeek, isWithinInterval } from 'date-fns';
import { de } from 'date-fns/locale';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";

export default function Dashboard() {

  // State für Daten
  const [workouts, setWorkouts] = useState<Workouts[]>([]);
  const [ernaehrung, setErnaehrung] = useState<Ernaehrung[]>([]);
  const [koerperdaten, setKoerperdaten] = useState<Koerperdaten[]>([]);
  const [ziele, setZiele] = useState<Ziele[]>([]);

  // Loading & Error State
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Dialog State
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [dialogType, setDialogType] = useState<'workout' | 'ernaehrung'>('workout');

  // Form State für Workout
  const [workoutForm, setWorkoutForm] = useState({
    datum: format(new Date(), 'yyyy-MM-dd'),
    typ: 'push' as const,
    dauer_minuten: 60,
    stimmung: 'gut' as const,
    rest_day: false,
  });

  // Form State für Ernährung
  const [ernaehrungForm, setErnaehrungForm] = useState({
    datum: format(new Date(), 'yyyy-MM-dd'),
    mahlzeit_typ: 'mittagessen' as const,
    beschreibung: '',
    kalorien: 0,
    protein: 0,
    carbs: 0,
    fett: 0,
  });

  // Daten laden
  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    try {
      setLoading(true);
      setError(null);

      const [workoutsData, ernaehrungData, koerperdatenData, zieleData] = await Promise.all([
        LivingAppsService.getWorkouts(),
        LivingAppsService.getErnaehrung(),
        LivingAppsService.getKoerperdaten(),
        LivingAppsService.getZiele(),
      ]);

      setWorkouts(workoutsData);
      setErnaehrung(ernaehrungData);
      setKoerperdaten(koerperdatenData);
      setZiele(zieleData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Laden der Daten');
      toast.error("Fehler beim Laden der Daten");
    } finally {
      setLoading(false);
    }
  }

  // Handler für Workout erstellen
  async function handleCreateWorkout() {
    try {
      await LivingAppsService.createWorkout(workoutForm);
      toast.success("Workout wurde erstellt");
      setIsDialogOpen(false);
      loadData(); // Daten neu laden

      // Form zurücksetzen
      setWorkoutForm({
        datum: format(new Date(), 'yyyy-MM-dd'),
        typ: 'push',
        dauer_minuten: 60,
        stimmung: 'gut',
        rest_day: false,
      });
    } catch (err) {
      toast.error("Workout konnte nicht erstellt werden");
    }
  }

  // Handler für Ernährung erstellen
  async function handleCreateErnaehrung() {
    try {
      await LivingAppsService.createErnaehrungEntry(ernaehrungForm);
      toast.success("Mahlzeit wurde hinzugefügt");
      setIsDialogOpen(false);
      loadData();

      // Form zurücksetzen
      setErnaehrungForm({
        datum: format(new Date(), 'yyyy-MM-dd'),
        mahlzeit_typ: 'mittagessen',
        beschreibung: '',
        kalorien: 0,
        protein: 0,
        carbs: 0,
        fett: 0,
      });
    } catch (err) {
      toast.error("Mahlzeit konnte nicht hinzugefügt werden");
    }
  }

  // Berechnungen für KPIs
  const today = new Date();
  const last30Days = subDays(today, 30);

  // Aktive Ziele
  const activeZiel = ziele.find(z => z.fields.status === 'aktiv');

  // Workouts diese Woche
  const thisWeekStart = startOfWeek(today, { locale: de });
  const thisWeekEnd = endOfWeek(today, { locale: de });
  const workoutsThisWeek = workouts.filter(w => {
    if (!w.fields.datum || w.fields.rest_day) return false;
    const workoutDate = parseISO(w.fields.datum);
    return isWithinInterval(workoutDate, { start: thisWeekStart, end: thisWeekEnd });
  }).length;

  // Trainingstage-Ziel erreicht?
  const trainingsziel = activeZiel?.fields.trainingstage_pro_woche || 0;
  const trainingszielErreicht = workoutsThisWeek >= trainingsziel;

  // Kalorien & Protein heute
  const todayString = format(today, 'yyyy-MM-dd');
  const ernaehrungHeute = ernaehrung.filter(e => e.fields.datum === todayString);
  const kalorienHeute = ernaehrungHeute.reduce((sum, e) => sum + (e.fields.kalorien || 0), 0);
  const proteinHeute = ernaehrungHeute.reduce((sum, e) => sum + (e.fields.protein || 0), 0);

  // Kalorien- und Protein-Ziel
  const kalorienZiel = activeZiel?.fields.taeglich_kalorien || 0;
  const proteinZiel = activeZiel?.fields.taeglich_protein || 0;

  const kalorienProgress = kalorienZiel > 0 ? Math.round((kalorienHeute / kalorienZiel) * 100) : 0;
  const proteinProgress = proteinZiel > 0 ? Math.round((proteinHeute / proteinZiel) * 100) : 0;

  // Aktuelles Gewicht
  const sortedKoerperdaten = [...koerperdaten].sort((a, b) => {
    const dateA = a.fields.datum ? parseISO(a.fields.datum) : new Date(0);
    const dateB = b.fields.datum ? parseISO(b.fields.datum) : new Date(0);
    return dateB.getTime() - dateA.getTime();
  });
  const aktuellesGewicht = sortedKoerperdaten[0]?.fields.gewicht_kg;
  const vorherigesGewicht = sortedKoerperdaten[1]?.fields.gewicht_kg;
  const gewichtTrend = aktuellesGewicht && vorherigesGewicht
    ? aktuellesGewicht - vorherigesGewicht
    : null;

  // Gewichtsverlauf letzte 30 Tage
  const gewichtChartData = sortedKoerperdaten
    .filter(k => {
      if (!k.fields.datum) return false;
      const datum = parseISO(k.fields.datum);
      return datum >= last30Days;
    })
    .reverse()
    .map(k => ({
      datum: k.fields.datum ? format(parseISO(k.fields.datum), 'dd.MM', { locale: de }) : '',
      gewicht: k.fields.gewicht_kg || 0,
    }));

  // Kalorien-Verlauf letzte 7 Tage
  const kalorienChartData = Array.from({ length: 7 }, (_, i) => {
    const date = subDays(today, 6 - i);
    const dateString = format(date, 'yyyy-MM-dd');
    const dayErnaehrung = ernaehrung.filter(e => e.fields.datum === dateString);
    const kalorien = dayErnaehrung.reduce((sum, e) => sum + (e.fields.kalorien || 0), 0);
    const protein = dayErnaehrung.reduce((sum, e) => sum + (e.fields.protein || 0), 0);

    return {
      tag: format(date, 'EEE', { locale: de }),
      kalorien,
      protein,
      ziel: kalorienZiel,
    };
  });

  // Training nach Typ (letzte 30 Tage)
  const trainingByType: Record<string, number> = {};
  workouts
    .filter(w => {
      if (!w.fields.datum || w.fields.rest_day) return false;
      const datum = parseISO(w.fields.datum);
      return datum >= last30Days;
    })
    .forEach(w => {
      const typ = w.fields.typ || 'sonstiges';
      trainingByType[typ] = (trainingByType[typ] || 0) + 1;
    });

  const trainingTypeData = Object.entries(trainingByType).map(([typ, count]) => ({
    typ: typ.charAt(0).toUpperCase() + typ.slice(1),
    anzahl: count,
  }));

  // Loading State
  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="flex flex-col items-center gap-4">
          <Activity className="h-12 w-12 animate-spin text-primary" />
          <p className="text-muted-foreground">Lade Dashboard...</p>
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle className="text-destructive">Fehler</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">{error}</p>
            <Button onClick={loadData}>Erneut versuchen</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
        <div>
          <h1 className="text-4xl font-bold mb-2">Fitness & Ernährungs-Tracker</h1>
          <p className="text-muted-foreground">
            {format(today, 'EEEE, d. MMMM yyyy', { locale: de })}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          <Dialog open={isDialogOpen && dialogType === 'workout'} onOpenChange={(open) => {
            setIsDialogOpen(open);
            setDialogType('workout');
          }}>
            <DialogTrigger asChild>
              <Button onClick={() => setDialogType('workout')}>
                <Dumbbell className="mr-2 h-4 w-4" />
                Workout hinzufügen
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Neues Workout</DialogTitle>
                <DialogDescription>
                  Trage dein heutiges Training ein
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="workout-datum">Datum</Label>
                  <Input
                    id="workout-datum"
                    type="date"
                    value={workoutForm.datum}
                    onChange={(e) => setWorkoutForm({ ...workoutForm, datum: e.target.value })}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="workout-typ">Trainingstyp</Label>
                  <Select value={workoutForm.typ} onValueChange={(val: any) => setWorkoutForm({ ...workoutForm, typ: val })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="push">Push</SelectItem>
                      <SelectItem value="pull">Pull</SelectItem>
                      <SelectItem value="beine">Beine</SelectItem>
                      <SelectItem value="ganzkoerper">Ganzkörper</SelectItem>
                      <SelectItem value="oberkoerper">Oberkörper</SelectItem>
                      <SelectItem value="unterkoerper">Unterkörper</SelectItem>
                      <SelectItem value="cardio">Cardio</SelectItem>
                      <SelectItem value="sonstiges">Sonstiges</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="workout-dauer">Dauer (Minuten)</Label>
                  <Input
                    id="workout-dauer"
                    type="number"
                    value={workoutForm.dauer_minuten}
                    onChange={(e) => setWorkoutForm({ ...workoutForm, dauer_minuten: parseInt(e.target.value) || 0 })}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="workout-stimmung">Stimmung</Label>
                  <Select value={workoutForm.stimmung} onValueChange={(val: any) => setWorkoutForm({ ...workoutForm, stimmung: val })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="schlecht">Schlecht</SelectItem>
                      <SelectItem value="okay">Okay</SelectItem>
                      <SelectItem value="gut">Gut</SelectItem>
                      <SelectItem value="brutal">Brutal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Abbrechen
                </Button>
                <Button onClick={handleCreateWorkout}>
                  <Check className="mr-2 h-4 w-4" />
                  Speichern
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isDialogOpen && dialogType === 'ernaehrung'} onOpenChange={(open) => {
            setIsDialogOpen(open);
            setDialogType('ernaehrung');
          }}>
            <DialogTrigger asChild>
              <Button variant="outline" onClick={() => setDialogType('ernaehrung')}>
                <Plus className="mr-2 h-4 w-4" />
                Mahlzeit hinzufügen
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Neue Mahlzeit</DialogTitle>
                <DialogDescription>
                  Trage deine Mahlzeit ein
                </DialogDescription>
              </DialogHeader>

              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="ernaehrung-datum">Datum</Label>
                  <Input
                    id="ernaehrung-datum"
                    type="date"
                    value={ernaehrungForm.datum}
                    onChange={(e) => setErnaehrungForm({ ...ernaehrungForm, datum: e.target.value })}
                  />
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="mahlzeit-typ">Mahlzeitentyp</Label>
                  <Select value={ernaehrungForm.mahlzeit_typ} onValueChange={(val: any) => setErnaehrungForm({ ...ernaehrungForm, mahlzeit_typ: val })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="fruehstueck">Frühstück</SelectItem>
                      <SelectItem value="snack">Snack</SelectItem>
                      <SelectItem value="mittagessen">Mittagessen</SelectItem>
                      <SelectItem value="abendessen">Abendessen</SelectItem>
                      <SelectItem value="pre_workout">Pre-Workout</SelectItem>
                      <SelectItem value="post_workout">Post-Workout</SelectItem>
                      <SelectItem value="sonstiges">Sonstiges</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor="beschreibung">Beschreibung</Label>
                  <Textarea
                    id="beschreibung"
                    placeholder="Was hast du gegessen?"
                    value={ernaehrungForm.beschreibung}
                    onChange={(e) => setErnaehrungForm({ ...ernaehrungForm, beschreibung: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="kalorien">Kalorien (kcal)</Label>
                    <Input
                      id="kalorien"
                      type="number"
                      value={ernaehrungForm.kalorien}
                      onChange={(e) => setErnaehrungForm({ ...ernaehrungForm, kalorien: parseInt(e.target.value) || 0 })}
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="protein">Protein (g)</Label>
                    <Input
                      id="protein"
                      type="number"
                      value={ernaehrungForm.protein}
                      onChange={(e) => setErnaehrungForm({ ...ernaehrungForm, protein: parseInt(e.target.value) || 0 })}
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="carbs">Carbs (g)</Label>
                    <Input
                      id="carbs"
                      type="number"
                      value={ernaehrungForm.carbs}
                      onChange={(e) => setErnaehrungForm({ ...ernaehrungForm, carbs: parseInt(e.target.value) || 0 })}
                    />
                  </div>

                  <div className="grid gap-2">
                    <Label htmlFor="fett">Fett (g)</Label>
                    <Input
                      id="fett"
                      type="number"
                      value={ernaehrungForm.fett}
                      onChange={(e) => setErnaehrungForm({ ...ernaehrungForm, fett: parseInt(e.target.value) || 0 })}
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Abbrechen
                </Button>
                <Button onClick={handleCreateErnaehrung}>
                  <Check className="mr-2 h-4 w-4" />
                  Speichern
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {/* Trainingstage diese Woche */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Trainingstage diese Woche</CardTitle>
            <Dumbbell className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {workoutsThisWeek} / {trainingsziel || '?'}
            </div>
            <div className="flex items-center gap-2 mt-2">
              {trainingszielErreicht ? (
                <Badge variant="default" className="bg-green-500">
                  <Check className="mr-1 h-3 w-3" />
                  Ziel erreicht
                </Badge>
              ) : (
                <Badge variant="secondary">
                  {trainingsziel - workoutsThisWeek} noch benötigt
                </Badge>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Kalorien heute */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Kalorien heute</CardTitle>
            <Flame className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {kalorienHeute.toLocaleString('de-DE')} kcal
            </div>
            <div className="flex items-center gap-2 mt-2">
              <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full ${kalorienProgress >= 90 && kalorienProgress <= 110 ? 'bg-green-500' : kalorienProgress > 110 ? 'bg-orange-500' : 'bg-blue-500'}`}
                  style={{ width: `${Math.min(kalorienProgress, 100)}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {kalorienProgress}%
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Ziel: {kalorienZiel.toLocaleString('de-DE')} kcal
            </p>
          </CardContent>
        </Card>

        {/* Protein heute */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Protein heute</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {proteinHeute} g
            </div>
            <div className="flex items-center gap-2 mt-2">
              <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                <div
                  className={`h-full ${proteinProgress >= 100 ? 'bg-green-500' : 'bg-blue-500'}`}
                  style={{ width: `${Math.min(proteinProgress, 100)}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground whitespace-nowrap">
                {proteinProgress}%
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Ziel: {proteinZiel} g
            </p>
          </CardContent>
        </Card>

        {/* Gewicht */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Aktuelles Gewicht</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {aktuellesGewicht ? `${aktuellesGewicht} kg` : 'Keine Daten'}
            </div>
            {gewichtTrend !== null && (
              <div className="flex items-center gap-1 mt-2">
                {gewichtTrend > 0 ? (
                  <>
                    <TrendingUp className="h-4 w-4 text-green-500" />
                    <span className="text-sm text-green-500">+{gewichtTrend.toFixed(1)} kg</span>
                  </>
                ) : gewichtTrend < 0 ? (
                  <>
                    <TrendingDown className="h-4 w-4 text-red-500" />
                    <span className="text-sm text-red-500">{gewichtTrend.toFixed(1)} kg</span>
                  </>
                ) : (
                  <span className="text-sm text-muted-foreground">Keine Änderung</span>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Gewichtsverlauf */}
        <Card>
          <CardHeader>
            <CardTitle>Gewichtsverlauf</CardTitle>
            <CardDescription>Letzte 30 Tage</CardDescription>
          </CardHeader>
          <CardContent>
            {gewichtChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={gewichtChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="datum" />
                  <YAxis domain={['dataMin - 2', 'dataMax + 2']} />
                  <Tooltip />
                  <Line type="monotone" dataKey="gewicht" stroke="#8884d8" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                Keine Daten vorhanden
              </div>
            )}
          </CardContent>
        </Card>

        {/* Kalorien & Protein letzte 7 Tage */}
        <Card>
          <CardHeader>
            <CardTitle>Ernährung</CardTitle>
            <CardDescription>Kalorien & Protein - Letzte 7 Tage</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={kalorienChartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="tag" />
                <YAxis yAxisId="left" orientation="left" stroke="#8884d8" />
                <YAxis yAxisId="right" orientation="right" stroke="#82ca9d" />
                <Tooltip />
                <Legend />
                <Bar yAxisId="left" dataKey="kalorien" fill="#8884d8" name="Kalorien (kcal)" />
                <Bar yAxisId="right" dataKey="protein" fill="#82ca9d" name="Protein (g)" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Training nach Typ */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Training nach Typ</CardTitle>
          <CardDescription>Verteilung der letzten 30 Tage</CardDescription>
        </CardHeader>
        <CardContent>
          {trainingTypeData.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={trainingTypeData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis type="category" dataKey="typ" />
                <Tooltip />
                <Bar dataKey="anzahl" fill="#8884d8" name="Anzahl Workouts" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-[300px] text-muted-foreground">
              Keine Daten vorhanden
            </div>
          )}
        </CardContent>
      </Card>

      {/* Letzte Aktivitäten */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Letzte Workouts */}
        <Card>
          <CardHeader>
            <CardTitle>Letzte Workouts</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {workouts
                .filter(w => !w.fields.rest_day)
                .sort((a, b) => {
                  const dateA = a.fields.datum ? parseISO(a.fields.datum) : new Date(0);
                  const dateB = b.fields.datum ? parseISO(b.fields.datum) : new Date(0);
                  return dateB.getTime() - dateA.getTime();
                })
                .slice(0, 5)
                .map(workout => (
                  <div key={workout.record_id} className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex items-center gap-3">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <div>
                        <p className="font-medium">
                          {workout.fields.typ ? workout.fields.typ.charAt(0).toUpperCase() + workout.fields.typ.slice(1) : 'Training'}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {workout.fields.datum ? format(parseISO(workout.fields.datum), 'dd.MM.yyyy', { locale: de }) : 'Kein Datum'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {workout.fields.dauer_minuten && (
                        <Badge variant="secondary">{workout.fields.dauer_minuten} min</Badge>
                      )}
                      {workout.fields.stimmung && (
                        <Badge variant={
                          workout.fields.stimmung === 'brutal' ? 'default' :
                          workout.fields.stimmung === 'gut' ? 'default' :
                          'secondary'
                        }>
                          {workout.fields.stimmung === 'brutal' ? '💪' :
                           workout.fields.stimmung === 'gut' ? '😊' :
                           workout.fields.stimmung === 'okay' ? '😐' : '😔'}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}

              {workouts.filter(w => !w.fields.rest_day).length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  Noch keine Workouts vorhanden
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Mahlzeiten heute */}
        <Card>
          <CardHeader>
            <CardTitle>Mahlzeiten heute</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {ernaehrungHeute.length > 0 ? (
                ernaehrungHeute.map(mahlzeit => (
                  <div key={mahlzeit.record_id} className="flex items-center justify-between p-3 rounded-lg border">
                    <div className="flex-1">
                      <p className="font-medium">
                        {mahlzeit.fields.mahlzeit_typ ?
                          mahlzeit.fields.mahlzeit_typ === 'fruehstueck' ? 'Frühstück' :
                          mahlzeit.fields.mahlzeit_typ === 'mittagessen' ? 'Mittagessen' :
                          mahlzeit.fields.mahlzeit_typ === 'abendessen' ? 'Abendessen' :
                          mahlzeit.fields.mahlzeit_typ === 'pre_workout' ? 'Pre-Workout' :
                          mahlzeit.fields.mahlzeit_typ === 'post_workout' ? 'Post-Workout' :
                          mahlzeit.fields.mahlzeit_typ.charAt(0).toUpperCase() + mahlzeit.fields.mahlzeit_typ.slice(1)
                          : 'Mahlzeit'
                        }
                      </p>
                      {mahlzeit.fields.beschreibung && (
                        <p className="text-sm text-muted-foreground line-clamp-1">
                          {mahlzeit.fields.beschreibung}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-2 ml-4">
                      {mahlzeit.fields.kalorien && (
                        <Badge variant="secondary">{mahlzeit.fields.kalorien} kcal</Badge>
                      )}
                      {mahlzeit.fields.protein && (
                        <Badge variant="outline">{mahlzeit.fields.protein}g P</Badge>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  Noch keine Mahlzeiten heute
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
