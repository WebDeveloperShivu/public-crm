import { useState } from "react";
import { ProtectedLayout } from "@/components/layout";
import { useGetContact, useCreateActivity, useUpdateContact } from "@workspace/api-client-react";
import { useAuthHeaders } from "@/lib/auth";
import { useParams, Link } from "wouter";
import { format } from "date-fns";
import { ArrowLeft, Building2, Mail, Phone, Calendar, Tag, Briefcase, Plus, MessageSquare, PhoneCall, StickyNote, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { getGetContactQueryKey } from "@workspace/api-client-react";

const stageColors: Record<string, string> = {
  lead: "bg-slate-100 text-slate-700 border-slate-200",
  qualified: "bg-blue-100 text-blue-700 border-blue-200",
  proposal: "bg-purple-100 text-purple-700 border-purple-200",
  negotiation: "bg-amber-100 text-amber-700 border-amber-200",
  won: "bg-emerald-100 text-emerald-700 border-emerald-200",
  lost: "bg-red-100 text-red-700 border-red-200"
};

const activitySchema = z.object({
  type: z.enum(["note", "call", "email"]),
  body: z.string().min(1, "Activity detail is required")
});

type ActivityValues = z.infer<typeof activitySchema>;

export default function ContactDetail() {
  const { id } = useParams<{ id: string }>();
  const { headers } = useAuthHeaders();
  const queryClient = useQueryClient();
  
  const { data: contact, isLoading } = useGetContact(id!, { request: { headers } });
  const createActivity = useCreateActivity({ request: { headers } });
  const updateContact = useUpdateContact({ request: { headers } });

  const [activeTab, setActiveTab] = useState<"note"|"call"|"email">("note");
  const [activityBody, setActivityBody] = useState("");
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const { register, handleSubmit } = useForm({
    defaultValues: contact || {},
  });

  const onUpdateContact = (data: any) => {
    updateContact.mutate({ id: id!, data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetContactQueryKey(id!) });
        setIsEditModalOpen(false);
      }
    });
  };

  const handleCreateActivity = () => {
    if (!activityBody.trim()) return;
    createActivity.mutate({
      data: {
        contactId: id!,
        type: activeTab,
        body: activityBody
      }
    }, {
      onSuccess: () => {
        setActivityBody("");
        queryClient.invalidateQueries({ queryKey: getGetContactQueryKey(id!) });
      }
    });
  };

  if (isLoading) return (
    <ProtectedLayout>
      <div className="h-full flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    </ProtectedLayout>
  );

  if (!contact) return (
    <ProtectedLayout>
      <div className="p-8 text-center text-muted-foreground">Contact not found.</div>
    </ProtectedLayout>
  );

  return (
    <ProtectedLayout>
      <div className="p-6 md:p-8 max-w-7xl mx-auto w-full">
        <div className="mb-6">
          <Link href="/contacts" className="text-sm text-muted-foreground hover:text-foreground flex items-center w-fit transition-colors">
            <ArrowLeft className="h-4 w-4 mr-1" />
            Back to contacts
          </Link>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Left Column: Contact Details & Deals */}
          <div className="w-full lg:w-1/3 space-y-6">
            <Card className="rounded-2xl border-border shadow-sm overflow-hidden">
              <div className="h-24 bg-gradient-to-r from-primary/80 to-primary"></div>
              <CardContent className="pt-0 relative">
                <div className="flex justify-between items-start">
                  <div className="h-20 w-20 rounded-2xl bg-card border-4 border-card shadow-sm -mt-10 flex items-center justify-center text-3xl font-display font-bold text-primary bg-primary/10">
                    {contact.name.charAt(0)}
                  </div>
                  
                  <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
                    <DialogTrigger asChild>
                      <Button variant="outline" size="sm" className="mt-4 rounded-lg">Edit</Button>
                    </DialogTrigger>
                    <DialogContent className="rounded-2xl">
                      <DialogHeader>
                        <DialogTitle>Edit Contact</DialogTitle>
                      </DialogHeader>
                      <form onSubmit={handleSubmit(onUpdateContact)} className="space-y-4 mt-4">
                        <div className="space-y-2">
                          <Label>Name</Label>
                          <Input {...register("name")} defaultValue={contact.name} />
                        </div>
                        <div className="space-y-2">
                          <Label>Email</Label>
                          <Input {...register("email")} defaultValue={contact.email} />
                        </div>
                        <div className="space-y-2">
                          <Label>Company</Label>
                          <Input {...register("company")} defaultValue={contact.company || ""} />
                        </div>
                        <div className="space-y-2">
                          <Label>Phone</Label>
                          <Input {...register("phone")} defaultValue={contact.phone || ""} />
                        </div>
                        <Button type="submit" disabled={updateContact.isPending} className="w-full">
                          Save Changes
                        </Button>
                      </form>
                    </DialogContent>
                  </Dialog>
                </div>
                
                <h1 className="text-2xl font-display font-bold mt-3 text-foreground">{contact.name}</h1>
                {contact.company && <p className="text-muted-foreground flex items-center mt-1"><Building2 className="h-4 w-4 mr-1.5" />{contact.company}</p>}

                <div className="mt-6 space-y-3">
                  <div className="flex items-center text-sm">
                    <Mail className="h-4 w-4 mr-3 text-muted-foreground" />
                    <a href={`mailto:${contact.email}`} className="text-primary hover:underline">{contact.email}</a>
                  </div>
                  {contact.phone && (
                    <div className="flex items-center text-sm">
                      <Phone className="h-4 w-4 mr-3 text-muted-foreground" />
                      <span className="text-foreground">{contact.phone}</span>
                    </div>
                  )}
                  <div className="flex items-center text-sm">
                    <Calendar className="h-4 w-4 mr-3 text-muted-foreground" />
                    <span className="text-foreground">Added {format(new Date(contact.createdAt), "MMM d, yyyy")}</span>
                  </div>
                </div>

                {contact.tags.length > 0 && (
                  <div className="mt-6 pt-6 border-t border-border flex flex-wrap gap-2">
                    <Tag className="h-4 w-4 text-muted-foreground mr-1" />
                    {contact.tags.map((t, i) => (
                      <Badge key={i} variant="secondary" className="rounded-md font-normal">{t}</Badge>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-border shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg font-display flex items-center justify-between">
                  <span className="flex items-center"><Briefcase className="h-5 w-5 mr-2 text-primary" /> Active Deals</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {contact.deals?.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No deals associated yet.</p>
                ) : (
                  <div className="space-y-3">
                    {contact.deals?.map(deal => (
                      <div key={deal.id} className="p-3 rounded-xl border border-border bg-secondary/30 hover:bg-secondary/60 transition-colors">
                        <div className="flex justify-between items-start mb-1">
                          <span className="font-semibold text-sm">{deal.title}</span>
                          <Badge variant="outline" className={`text-xs border ${stageColors[deal.stage] || stageColors.lead}`}>
                            {deal.stage}
                          </Badge>
                        </div>
                        {deal.value && <span className="text-sm font-medium text-muted-foreground">${Number(deal.value).toLocaleString()}</span>}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Column: Activity Feed */}
          <div className="w-full lg:w-2/3 flex flex-col h-[calc(100vh-12rem)]">
            <Card className="rounded-2xl border-border shadow-sm mb-6 shrink-0">
              <CardContent className="p-1">
                <div className="flex border-b border-border">
                  <button onClick={()=>setActiveTab("note")} className={`flex-1 py-3 text-sm font-medium flex justify-center items-center gap-2 transition-colors ${activeTab === 'note' ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground hover:bg-secondary/50'}`}>
                    <StickyNote className="h-4 w-4" /> Note
                  </button>
                  <button onClick={()=>setActiveTab("call")} className={`flex-1 py-3 text-sm font-medium flex justify-center items-center gap-2 transition-colors ${activeTab === 'call' ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground hover:bg-secondary/50'}`}>
                    <PhoneCall className="h-4 w-4" /> Log Call
                  </button>
                  <button onClick={()=>setActiveTab("email")} className={`flex-1 py-3 text-sm font-medium flex justify-center items-center gap-2 transition-colors ${activeTab === 'email' ? 'text-primary border-b-2 border-primary' : 'text-muted-foreground hover:bg-secondary/50'}`}>
                    <MessageSquare className="h-4 w-4" /> Email
                  </button>
                </div>
                <div className="p-4">
                  <Textarea 
                    placeholder={`Write a ${activeTab}...`} 
                    className="min-h-[100px] resize-none border-none focus-visible:ring-0 p-0 shadow-none bg-transparent"
                    value={activityBody}
                    onChange={(e)=>setActivityBody(e.target.value)}
                  />
                  <div className="flex justify-end mt-2 pt-2 border-t border-border">
                    <Button onClick={handleCreateActivity} disabled={!activityBody.trim() || createActivity.isPending} size="sm" className="rounded-lg px-6">
                      {createActivity.isPending ? "Saving..." : "Save Activity"}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="flex-1 overflow-y-auto pr-2 pb-8">
              <h3 className="font-display font-semibold text-lg mb-4">Activity History</h3>
              {contact.recentActivities?.length === 0 ? (
                <div className="text-center p-8 bg-card rounded-2xl border border-dashed border-border text-muted-foreground">
                  No activities recorded yet.
                </div>
              ) : (
                <div className="relative pl-4 space-y-6 before:absolute before:inset-0 before:ml-4 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-border">
                  {contact.recentActivities?.map((activity) => (
                    <div key={activity.id} className="relative flex items-start gap-4">
                      <div className="absolute left-0 -translate-x-1/2 w-8 h-8 rounded-full bg-card border-2 border-border flex items-center justify-center z-10">
                        {activity.type === 'note' && <StickyNote className="h-3.5 w-3.5 text-blue-500" />}
                        {activity.type === 'call' && <PhoneCall className="h-3.5 w-3.5 text-emerald-500" />}
                        {activity.type === 'email' && <MessageSquare className="h-3.5 w-3.5 text-purple-500" />}
                      </div>
                      <div className="pl-6 w-full">
                        <Card className="rounded-xl border-border shadow-sm bg-card">
                          <CardContent className="p-4">
                            <div className="flex justify-between items-start mb-2">
                              <span className="font-semibold text-sm capitalize">{activity.type}</span>
                              <span className="text-xs text-muted-foreground">{format(new Date(activity.createdAt), "MMM d, h:mm a")}</span>
                            </div>
                            <p className="text-sm text-foreground whitespace-pre-wrap">{activity.body}</p>
                          </CardContent>
                        </Card>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </ProtectedLayout>
  );
}
