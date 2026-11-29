import React from 'react';
import type { AthleteProfile } from '../types';
import { Card } from '@/components/ui/card';
import { UserRound, Target, ArrowUpRight, Activity } from 'lucide-react';

interface ProfileCardProps {
  profile: AthleteProfile;
}

const ProfileCard: React.FC<ProfileCardProps> = ({ profile }) => (
  <Card className="relative flex h-full min-h-72 flex-col overflow-hidden border-border/70 bg-gradient-to-br from-card via-card to-background p-6 sm:p-7 xl:min-h-0">
    <div className="pointer-events-none absolute -right-16 -top-16 size-44 rounded-full bg-primary/5 blur-3xl" />
    <div className="relative flex items-start justify-between">
      <div className="grid size-14 place-items-center rounded-2xl border border-primary/20 bg-primary/10 !text-primary">
        <UserRound size={25} strokeWidth={1.7} />
      </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/60 px-2.5 py-1 text-xs font-semibold uppercase tracking-wider !text-muted-foreground">
        <span className="size-1.5 rounded-full bg-primary" /> SG member
      </span>
    </div>
    <div className="relative mt-6">
      <p className="text-xs font-bold uppercase tracking-widest !text-muted-foreground">Perfil del atleta</p>
      <h2 className="mt-1 text-2xl font-semibold tracking-tight !text-white">{profile.name}</h2>
      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-border/70 bg-background/40 p-3.5">
        <Target size={15} className="mt-0.5 shrink-0 !text-primary" />
        <p className="text-xs leading-5 !text-muted-foreground">{profile.primaryGoalText}</p>
      </div>
    </div>
    <div className="relative mt-auto grid grid-cols-2 gap-3 pt-5">
      <div className="rounded-xl border border-border/70 bg-background/50 p-3.5">
        <div className="flex items-center gap-1.5 !text-muted-foreground"><Activity size={12} /><span className="text-xs font-semibold uppercase tracking-wider">Objetivo semanal</span></div>
        <p className="mt-2 text-xl font-semibold tabular-nums !text-white">{profile.weeklyRunningGoal}<span className="ml-1 text-xs font-semibold uppercase !text-muted-foreground">km</span></p>
      </div>
      <div className="rounded-xl border border-border/70 bg-background/50 p-3.5">
        <div className="flex items-center gap-1.5 !text-muted-foreground"><ArrowUpRight size={12} /><span className="text-xs font-semibold uppercase tracking-wider">Objetivo mensual</span></div>
        <p className="mt-2 text-xl font-semibold tabular-nums !text-white">{profile.monthlyRunningGoal}<span className="ml-1 text-xs font-semibold uppercase !text-muted-foreground">km</span></p>
      </div>
    </div>
  </Card>
);

export default ProfileCard;
