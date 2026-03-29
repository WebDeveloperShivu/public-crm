import { useState, useMemo } from "react";
import { ProtectedLayout } from "@/components/layout";
import { useListDeals, useUpdateDeal, useListContacts, useCreateDeal } from "@workspace/api-client-react";
import { useAuthHeaders } from "@/lib/auth";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { DealStage } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListDealsQueryKey } from "@workspace/api-client-react";
import { Plus, Loader2, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm, Controller } from "react-hook-form";

const COLUMNS = [
  { id: "lead", title: "Lead", color: "border-slate-200 bg-slate-50", text: "text-slate-700" },
  { id: "qualified", title: "Qualified", color: "border-blue-200 bg-blue-50", text: "text-blue-700" },
  { id: "proposal", title: "Proposal", color: "border-purple-200 bg-purple-50", text: "text-purple-700" },
  { id: "negotiation", title: "Negotiation", color: "border-amber-200 bg-amber-50", text: "text-amber-700" },
  { id: "won", title: "Won", color: "border-emerald-200 bg-emerald-50", text: "text-emerald-700" },
  { id: "lost", title: "Lost", color: "border-red-200 bg-red-50", text: "text-red-700" }
];

export default function Deals() {
  const { headers } = useAuthHeaders();
  const queryClient = useQueryClient();
  
  const { data: dealsData, isLoading } = useListDeals({ limit: 100 }, { request: { headers } });
  const { data: contactsData } = useListContacts({ limit: 100 }, { request: { headers } });
  const updateDeal = useUpdateDeal({ request: { headers } });
  const createDeal = useCreateDeal({ request: { headers } });

  const [isModalOpen, setIsModalOpen] = useState(false);
  const { register, handleSubmit, control, reset } = useForm();

  const boardData = useMemo(() => {
    const groups: Record<string, any[]> = {
      lead: [], qualified: [], proposal: [], negotiation: [], won: [], lost: []
    };
    if (dealsData?.data) {
      dealsData.data.forEach(deal => {
        if (groups[deal.stage]) groups[deal.stage].push(deal);
      });
    }
    return groups;
  }, [dealsData]);

  const handleDragEnd = (result: any) => {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    if (destination.droppableId === source.droppableId) return;

    // Optimistic Update
    queryClient.setQueryData(getListDealsQueryKey({ limit: 100 }), (old: any) => {
      if (!old) return old;
      return {
        ...old,
        data: old.data.map((d: any) => 
          d.id === draggableId ? { ...d, stage: destination.droppableId } : d
        )
      };
    });

    updateDeal.mutate({ 
      id: draggableId, 
      data: { stage: destination.droppableId as DealStage } 
    }, {
      onError: () => {
        // Rollback on error
        queryClient.invalidateQueries({ queryKey: getListDealsQueryKey({ limit: 100 }) });
      }
    });
  };

  const onSubmitNewDeal = (data: any) => {
    createDeal.mutate({
      data: {
        ...data,
        value: data.value ? Number(data.value) : undefined,
        stage: "lead"
      }
    }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListDealsQueryKey({ limit: 100 }) });
        setIsModalOpen(false);
        reset();
      }
    });
  };

  return (
    <ProtectedLayout>
      <div className="p-6 md:p-8 h-full flex flex-col w-full min-w-0">
        <div className="flex justify-between items-center mb-8 shrink-0">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground">Deals Pipeline</h1>
            <p className="text-muted-foreground mt-1">Track and manage your sales opportunities.</p>
          </div>
          
          <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
            <DialogTrigger asChild>
              <Button className="rounded-xl shadow-md shadow-primary/20 hover:shadow-lg transition-all">
                <Plus className="h-4 w-4 mr-2" />
                Add Deal
              </Button>
            </DialogTrigger>
            <DialogContent className="rounded-2xl">
              <DialogHeader>
                <DialogTitle>Create New Deal</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit(onSubmitNewDeal)} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label>Deal Name *</Label>
                  <Input {...register("title", { required: true })} placeholder="Q3 Enterprise Contract" />
                </div>
                <div className="space-y-2">
                  <Label>Value ($)</Label>
                  <Input type="number" {...register("value")} placeholder="15000" />
                </div>
                <div className="space-y-2">
                  <Label>Contact *</Label>
                  <Controller
                    name="contactId"
                    control={control}
                    rules={{ required: true }}
                    render={({ field }) => (
                      <Select onValueChange={field.onChange} value={field.value}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a contact" />
                        </SelectTrigger>
                        <SelectContent>
                          {contactsData?.data?.map((contact) => (
                            <SelectItem key={contact.id} value={contact.id}>{contact.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </div>
                <div className="pt-2 flex justify-end">
                  <Button type="submit" disabled={createDeal.isPending}>
                    Create Deal
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {isLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <div className="flex-1 overflow-x-auto pb-4">
            <DragDropContext onDragEnd={handleDragEnd}>
              <div className="flex gap-4 h-full min-h-[500px] min-w-max px-1">
                {COLUMNS.map((col) => (
                  <div key={col.id} className="w-[300px] flex flex-col shrink-0">
                    <div className={`px-4 py-3 rounded-t-xl border-t border-x ${col.color} flex justify-between items-center`}>
                      <h3 className={`font-semibold ${col.text}`}>{col.title}</h3>
                      <span className="text-xs bg-white/50 px-2 py-1 rounded-full font-bold">
                        {boardData[col.id]?.length || 0}
                      </span>
                    </div>
                    
                    <Droppable droppableId={col.id}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.droppableProps}
                          className={`flex-1 p-3 rounded-b-xl border-b border-x bg-secondary/30 ${snapshot.isDraggingOver ? 'bg-secondary/60' : ''} border-border`}
                        >
                          {boardData[col.id]?.map((deal, index) => {
                            const contact = contactsData?.data?.find(c => c.id === deal.contactId);
                            return (
                              <Draggable key={deal.id} draggableId={deal.id} index={index}>
                                {(provided, snapshot) => (
                                  <div
                                    ref={provided.innerRef}
                                    {...provided.draggableProps}
                                    {...provided.dragHandleProps}
                                    className={`mb-3 p-4 rounded-xl border border-border bg-card hover:border-primary/50 transition-colors shadow-sm ${snapshot.isDragging ? 'shadow-lg rotate-2 scale-105 z-50' : ''}`}
                                  >
                                    <div className="font-semibold text-foreground mb-1 leading-tight">{deal.title}</div>
                                    <div className="text-sm text-muted-foreground mb-3">{contact?.name || "Unknown"}</div>
                                    {deal.value && (
                                      <div className="flex justify-between items-center mt-3 pt-3 border-t border-border/50">
                                        <div className="flex items-center text-sm font-medium text-emerald-600">
                                          <DollarSign className="h-3.5 w-3.5 mr-0.5" />
                                          {Number(deal.value).toLocaleString()}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                )}
                              </Draggable>
                            );
                          })}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </div>
                ))}
              </div>
            </DragDropContext>
          </div>
        )}
      </div>
    </ProtectedLayout>
  );
}
