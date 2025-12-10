import { useState, useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { 
  Search, Plus, Upload, FolderPlus, Grid, List, 
  MoreVertical, Star, StarOff, Download, Trash2,
  File, Folder, Image, FileText, FileCode, Film,
  Music, Archive, ChevronRight, Home, Loader2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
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
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { useWallet } from '@/lib/wallet-context';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { encryptSymmetric, decryptSymmetric } from '@/lib/encryption';
import type { File as FileType } from '@shared/schema';
import type { ViewMode } from '@/lib/types';

const getFileIcon = (type: string, isFolder: boolean) => {
  if (isFolder) return Folder;
  if (type.startsWith('image/')) return Image;
  if (type.startsWith('video/')) return Film;
  if (type.startsWith('audio/')) return Music;
  if (type.includes('pdf') || type.includes('document')) return FileText;
  if (type.includes('code') || type.includes('javascript') || type.includes('typescript')) return FileCode;
  if (type.includes('zip') || type.includes('archive')) return Archive;
  return File;
};

const formatFileSize = (bytes: number) => {
  if (bytes === 0) return '-';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
};

export function DriveApp() {
  const { toast } = useToast();
  const { user } = useWallet();
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPath, setCurrentPath] = useState<{ id: string | null; name: string }[]>([{ id: null, name: 'Home' }]);
  const [isDragging, setIsDragging] = useState(false);
  const [isNewFolderDialogOpen, setIsNewFolderDialogOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const currentParentId = currentPath[currentPath.length - 1].id;

  const { data: files = [], isLoading } = useQuery<FileType[]>({
    queryKey: ['/api/files', user?.id, { parentId: currentParentId }],
    enabled: !!user?.id,
  });

  const createFolderMutation = useMutation({
    mutationFn: async (data: { userId: string; name: string; type: string; size: number; isFolder: boolean; parentId?: string }) => {
      const res = await apiRequest('POST', '/api/files', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/files', user?.id] });
      setIsNewFolderDialogOpen(false);
      setNewFolderName('');
      toast({ title: 'Folder created' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to create folder.', variant: 'destructive' });
    },
  });

  const toggleStarMutation = useMutation({
    mutationFn: async ({ id, starred }: { id: string; starred: boolean }) => {
      const res = await apiRequest('PATCH', `/api/files/${id}`, { starred });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/files', user?.id] });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update file.', variant: 'destructive' });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiRequest('DELETE', `/api/files/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/files', user?.id] });
      toast({ title: 'File deleted' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to delete file.', variant: 'destructive' });
    },
  });

  const filteredFiles = files.filter(file => 
    file.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const folders = filteredFiles.filter(f => f.isFolder);
  const regularFiles = filteredFiles.filter(f => !f.isFolder);
  const sortedFiles = [...folders, ...regularFiles];

  const uploadFileMutation = useMutation({
    mutationFn: async (data: { userId: string; name: string; type: string; size: number; encryptedData: string; parentId?: string }) => {
      const res = await apiRequest('POST', '/api/files', data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/files', user?.id] });
      toast({ title: 'File uploaded', description: 'Your file has been encrypted and saved.' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to upload file.', variant: 'destructive' });
    },
  });

  const handleFileUpload = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !user?.id) return;
    
    setIsUploading(true);
    try {
      for (const file of Array.from(fileList)) {
        const arrayBuffer = await file.arrayBuffer();
        const base64 = btoa(
          new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), '')
        );
        
        const { encrypted, nonce } = encryptSymmetric(base64);
        const encryptedData = JSON.stringify({ encrypted, nonce, originalType: file.type });
        
        await uploadFileMutation.mutateAsync({
          userId: user?.id,
          name: file.name,
          type: file.type,
          size: file.size,
          encryptedData,
          parentId: currentParentId || undefined,
        });
      }
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDownload = async (file: FileType) => {
    if (!file.encryptedData) {
      toast({ title: 'Error', description: 'No file data available.', variant: 'destructive' });
      return;
    }
    
    try {
      const parsed = JSON.parse(file.encryptedData);
      if (parsed.encrypted && parsed.nonce) {
        const decrypted = decryptSymmetric(parsed.encrypted, parsed.nonce);
        if (decrypted) {
          const byteCharacters = atob(decrypted);
          const byteArray = new Uint8Array(byteCharacters.length);
          for (let i = 0; i < byteCharacters.length; i++) {
            byteArray[i] = byteCharacters.charCodeAt(i);
          }
          const blob = new Blob([byteArray], { type: parsed.originalType || file.type });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = file.name;
          a.click();
          URL.revokeObjectURL(url);
          return;
        }
      }
      toast({ title: 'Error', description: 'Failed to decrypt file.', variant: 'destructive' });
    } catch {
      toast({ title: 'Error', description: 'Failed to download file.', variant: 'destructive' });
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileUpload(e.dataTransfer.files);
  };

  const handleCreateFolder = () => {
    if (!user?.id || !newFolderName.trim()) return;
    createFolderMutation.mutate({
      userId: user?.id,
      name: newFolderName.trim(),
      type: 'folder',
      size: 0,
      isFolder: true,
      parentId: currentParentId || undefined,
    });
  };

  const handleFolderClick = (file: FileType) => {
    if (file.isFolder) {
      setCurrentPath(prev => [...prev, { id: file.id, name: file.name }]);
    }
  };

  const handleBreadcrumbClick = (index: number) => {
    setCurrentPath(prev => prev.slice(0, index + 1));
  };

  const totalSize = files.reduce((acc, f) => acc + f.size, 0);


  return (
    <div className="flex flex-col h-full">
      <div className="p-4 flex items-center gap-4 border-b border-border/50 flex-wrap">
        <div className="flex items-center gap-1 text-sm">
          {currentPath.map((path, index) => (
            <div key={index} className="flex items-center">
              {index > 0 && <ChevronRight className="w-4 h-4 text-muted-foreground" />}
              <Button 
                variant="ghost" 
                size="sm" 
                className="gap-1"
                onClick={() => handleBreadcrumbClick(index)}
                data-testid={`button-breadcrumb-${index}`}
              >
                {index === 0 && <Home className="w-4 h-4" />}
                {path.name}
              </Button>
            </div>
          ))}
        </div>

        <div className="flex-1" />

        <div className="relative w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-drive-search"
          />
        </div>

        <div className="flex items-center border border-border rounded-lg p-1">
          <Button
            size="icon"
            variant={viewMode === 'grid' ? 'secondary' : 'ghost'}
            className="w-8 h-8"
            onClick={() => setViewMode('grid')}
            data-testid="button-view-grid"
          >
            <Grid className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant={viewMode === 'list' ? 'secondary' : 'ghost'}
            className="w-8 h-8"
            onClick={() => setViewMode('list')}
            data-testid="button-view-list"
          >
            <List className="w-4 h-4" />
          </Button>
        </div>

        <Dialog open={isNewFolderDialogOpen} onOpenChange={setIsNewFolderDialogOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" className="gap-2" data-testid="button-new-folder">
              <FolderPlus className="w-4 h-4" />
              New Folder
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create New Folder</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>Folder Name</Label>
                <Input
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="My Folder"
                  data-testid="input-folder-name"
                />
              </div>
              <Button
                className="w-full"
                onClick={handleCreateFolder}
                disabled={!newFolderName.trim() || createFolderMutation.isPending}
                data-testid="button-create-folder"
              >
                {createFolderMutation.isPending && <Loader2 className="w-4 h-4 animate-spin mr-2" />}
                Create Folder
              </Button>
            </div>
          </DialogContent>
        </Dialog>

        <input
          type="file"
          ref={fileInputRef}
          onChange={(e) => handleFileUpload(e.target.files)}
          className="hidden"
          multiple
          data-testid="input-file-upload"
        />
        <Button 
          className="gap-2" 
          data-testid="button-upload"
          onClick={() => fileInputRef.current?.click()}
          disabled={isUploading}
        >
          {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          {isUploading ? 'Uploading...' : 'Upload'}
        </Button>
      </div>

      <ScrollArea 
        className="flex-1 p-4"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {isDragging && (
          <div className="absolute inset-4 border-2 border-dashed border-primary rounded-xl bg-primary/5 flex items-center justify-center z-10">
            <div className="text-center">
              <Upload className="w-12 h-12 mx-auto mb-2 text-primary" />
              <p className="text-lg font-medium">Drop files here to upload</p>
              <p className="text-sm text-muted-foreground">Files will be encrypted before upload</p>
            </div>
          </div>
        )}

        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            {sortedFiles.map((file) => {
              const Icon = getFileIcon(file.type, file.isFolder || false);
              return (
                <div
                  key={file.id}
                  className="group relative p-4 rounded-xl hover-elevate cursor-pointer text-center"
                  onClick={() => handleFolderClick(file)}
                  data-testid={`file-item-${file.id}`}
                >
                  <div className={`w-16 h-16 mx-auto mb-3 rounded-xl flex items-center justify-center ${
                    file.isFolder ? 'bg-blue-500/10' : 'bg-muted'
                  }`}>
                    <Icon className={`w-8 h-8 ${file.isFolder ? 'text-blue-500' : 'text-muted-foreground'}`} />
                  </div>
                  <p className="text-sm font-medium truncate">{file.name}</p>
                  {!file.isFolder && (
                    <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
                  )}
                  
                  <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="icon" variant="ghost" className="w-7 h-7">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => toggleStarMutation.mutate({ id: file.id, starred: !file.starred })}>
                          {file.starred ? <StarOff className="w-4 h-4 mr-2" /> : <Star className="w-4 h-4 mr-2" />}
                          {file.starred ? 'Remove Star' : 'Add Star'}
                        </DropdownMenuItem>
                        {!file.isFolder && file.encryptedData && (
                          <DropdownMenuItem onClick={() => handleDownload(file)}>
                            <Download className="w-4 h-4 mr-2" />
                            Download
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive" onClick={() => deleteMutation.mutate(file.id)}>
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {file.starred && (
                    <Star className="absolute top-2 left-2 w-4 h-4 fill-yellow-500 text-yellow-500" />
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-1">
            <div className="grid grid-cols-12 gap-4 px-4 py-2 text-xs text-muted-foreground font-medium">
              <div className="col-span-6">Name</div>
              <div className="col-span-2">Size</div>
              <div className="col-span-3">Modified</div>
              <div className="col-span-1"></div>
            </div>
            
            {sortedFiles.map((file) => {
              const Icon = getFileIcon(file.type, file.isFolder || false);
              return (
                <div
                  key={file.id}
                  className="grid grid-cols-12 gap-4 items-center px-4 py-3 rounded-lg hover-elevate cursor-pointer group"
                  onClick={() => handleFolderClick(file)}
                  data-testid={`file-row-${file.id}`}
                >
                  <div className="col-span-6 flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      file.isFolder ? 'bg-blue-500/10' : 'bg-muted'
                    }`}>
                      <Icon className={`w-5 h-5 ${file.isFolder ? 'text-blue-500' : 'text-muted-foreground'}`} />
                    </div>
                    <span className="font-medium truncate flex items-center gap-2">
                      {file.name}
                      {file.starred && <Star className="w-3 h-3 fill-yellow-500 text-yellow-500" />}
                    </span>
                  </div>
                  <div className="col-span-2 text-sm text-muted-foreground">
                    {formatFileSize(file.size)}
                  </div>
                  <div className="col-span-3 text-sm text-muted-foreground">
                    {file.updatedAt ? new Date(file.updatedAt).toLocaleDateString() : '-'}
                  </div>
                  <div className="col-span-1 flex justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="icon" variant="ghost" className="w-7 h-7">
                          <MoreVertical className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => toggleStarMutation.mutate({ id: file.id, starred: !file.starred })}>
                          {file.starred ? <StarOff className="w-4 h-4 mr-2" /> : <Star className="w-4 h-4 mr-2" />}
                          {file.starred ? 'Remove Star' : 'Add Star'}
                        </DropdownMenuItem>
                        {!file.isFolder && file.encryptedData && (
                          <DropdownMenuItem onClick={() => handleDownload(file)}>
                            <Download className="w-4 h-4 mr-2" />
                            Download
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="text-destructive" onClick={() => deleteMutation.mutate(file.id)}>
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {!isLoading && sortedFiles.length === 0 && (
          <div className="flex flex-col items-center justify-center h-64 text-muted-foreground">
            <Folder className="w-12 h-12 mb-4 opacity-50" />
            <p>No files found</p>
            <p className="text-sm">Upload files or create a new folder</p>
          </div>
        )}
      </ScrollArea>

      <div className="p-4 border-t border-border/50 flex items-center justify-between gap-4">
        <div className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{formatFileSize(totalSize)}</span> of 10 GB used
        </div>
        <Badge variant="secondary">Encrypted with AES-256</Badge>
      </div>
    </div>
  );
}
