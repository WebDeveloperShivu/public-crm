import { useState } from "react";
import { ProtectedLayout } from "@/components/layout";
import { useListContacts, useCreateContact } from "@workspace/api-client-react";
import { useAuthHeaders } from "@/lib/auth";
import { useDebounceValue } from "usehooks-ts";
import { Link } from "wouter";
import { Plus, Search, Building2, Mail, Loader2, Filter, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQueryClient } from "@tanstack/react-query";
import { getListContactsQueryKey } from "@workspace/api-client-react";

const createContactSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().optional(),
  company: z.string().optional(),
  tags: z.string().transform(val => val.split(",").map(t => t.trim()).filter(Boolean)).optional(),
});

type CreateContactValues = z.infer<typeof createContactSchema>;

export default function Contacts() {
  const { headers } = useAuthHeaders();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebounceValue(search, 300);
  const [tagFilter, setTagFilter] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);

  const { data, isLoading } = useListContacts(
    { 
      search: debouncedSearch || undefined, 
      tag: tagFilter || undefined, 
      page: 1, 
      limit: 50 
    },
    { request: { headers } }
  );

  const createMutation = useCreateContact({ request: { headers } });

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateContactValues>({
    resolver: zodResolver(createContactSchema)
  });

  const onSubmit = (formData: CreateContactValues) => {
    createMutation.mutate(
      { data: formData },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: [getListContactsQueryKey()[0]] });
          setIsModalOpen(false);
          reset();
        }
      }
    );
  };

  return (
    <ProtectedLayout>
      <div className="p-6 md:p-8 max-w-7xl mx-auto w-full">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground">Contacts</h1>
            <p className="text-muted-foreground mt-1">Manage your customer relationships and leads.</p>
          </div>
          
          <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
            <DialogTrigger asChild>
              <Button className="rounded-xl shadow-md shadow-primary/20 hover:shadow-lg hover:-translate-y-0.5 transition-all">
                <Plus className="h-4 w-4 mr-2" />
                New Contact
              </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md rounded-2xl">
              <DialogHeader>
                <DialogTitle className="font-display text-xl">Add New Contact</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label>Full Name *</Label>
                  <Input {...register("name")} className="rounded-lg" placeholder="Jane Doe" />
                  {errors.name && <span className="text-xs text-destructive">{errors.name.message}</span>}
                </div>
                <div className="space-y-2">
                  <Label>Email Address *</Label>
                  <Input {...register("email")} type="email" className="rounded-lg" placeholder="jane@example.com" />
                  {errors.email && <span className="text-xs text-destructive">{errors.email.message}</span>}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input {...register("phone")} className="rounded-lg" placeholder="+1 (555) 000-0000" />
                  </div>
                  <div className="space-y-2">
                    <Label>Company</Label>
                    <Input {...register("company")} className="rounded-lg" placeholder="Acme Inc." />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Tags (comma separated)</Label>
                  <Input {...register("tags" as any)} className="rounded-lg" placeholder="vip, enterprise, lead" />
                </div>
                <div className="pt-4 flex justify-end">
                  <Button type="submit" disabled={createMutation.isPending} className="rounded-xl w-full sm:w-auto">
                    {createMutation.isPending ? "Creating..." : "Create Contact"}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Search contacts by name or email..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-11 rounded-xl bg-card border-border shadow-sm"
            />
          </div>
          <div className="relative w-full sm:w-64">
            <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder="Filter by tag..." 
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="pl-10 h-11 rounded-xl bg-card border-border shadow-sm"
            />
          </div>
        </div>

        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="p-12 flex justify-center items-center">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : data?.data?.length === 0 ? (
            <div className="p-16 text-center">
              <div className="h-16 w-16 bg-secondary rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">No contacts found</h3>
              <p className="text-muted-foreground mt-1">Try adjusting your search or create a new contact.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-border bg-secondary/50 text-sm font-medium text-muted-foreground">
                    <th className="px-6 py-4">Name</th>
                    <th className="px-6 py-4">Contact</th>
                    <th className="px-6 py-4">Company</th>
                    <th className="px-6 py-4">Tags</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data?.data.map((contact) => (
                    <tr key={contact.id} className="hover:bg-secondary/30 transition-colors group">
                      <td className="px-6 py-4">
                        <Link href={`/contacts/${contact.id}`} className="font-semibold text-foreground group-hover:text-primary transition-colors">
                          {contact.name}
                        </Link>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center text-sm text-muted-foreground">
                          <Mail className="h-3.5 w-3.5 mr-2 opacity-70" />
                          {contact.email}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        {contact.company ? (
                          <div className="flex items-center text-sm text-foreground">
                            <Building2 className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                            {contact.company}
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex gap-1.5 flex-wrap">
                          {contact.tags.map((tag, i) => (
                            <Badge key={i} variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20 font-medium rounded-md px-2 py-0.5 text-xs">
                              {tag}
                            </Badge>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </ProtectedLayout>
  );
}
