import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Camera, ImageUp, Search, Trash2, UserPlus, FileImage, Loader2, Hospital, ArrowDown, ArrowUp, Download } from 'lucide-react';
import { extractProfessionalsFromImage } from './services/geminiService';
import { Professional, ExtractedProfessional } from './types';
import { cn } from './lib/utils';

export default function App() {
  const [contacts, setContacts] = useState<Professional[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [selectedHospital, setSelectedHospital] = useState('KFH SJ');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [specialtyFilter, setSpecialtyFilter] = useState('');
  const [hospitalFilter, setHospitalFilter] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'role' | 'specialty'>('name');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Load from local storage
    const saved = localStorage.getItem('med_contacts');
    if (saved) {
      try {
        let parsedContacts = JSON.parse(saved);
        let migrated = false;
        parsedContacts = parsedContacts.map((c: any) => {
          if (!c.hospital) {
            migrated = true;
            return { ...c, hospital: 'KFH SJ' };
          }
          return c;
        });
        setContacts(parsedContacts);
        if (migrated) {
          localStorage.setItem('med_contacts', JSON.stringify(parsedContacts));
        }
      } catch (e) {
        console.error("Failed to load contacts:", e);
      }
    }
  }, []);

  const saveContacts = (newContacts: Professional[]) => {
    setContacts(newContacts);
    localStorage.setItem('med_contacts', JSON.stringify(newContacts));
  };

  const deduplicateAndAdd = (newEntries: ExtractedProfessional[]) => {
    const generateHash = (c: any) => 
      `${c.name}-${c.role}-${c.specialty}-${c.hospital || selectedHospital}`.toLowerCase().replace(/\s+/g, '');
    
    let addedCount = 0;
    const currentList = [...contacts];
    
    newEntries.forEach(entry => {
      const newEntryWithHospital = { ...entry, hospital: selectedHospital };
      const hash = generateHash(newEntryWithHospital);
      const isDuplicate = currentList.some(existing => generateHash(existing) === hash);
      if (!isDuplicate) {
        currentList.push({ ...newEntryWithHospital, id: crypto.randomUUID() });
        addedCount++;
      }
    });

    if (addedCount > 0) {
      saveContacts(currentList);
      alert(`Added ${addedCount} new professional(s) under ${selectedHospital}.`);
    } else {
      alert("No new professionals found (all were duplicates).");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsExtracting(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64DataWithPrefix = reader.result as string;
        // Strip data prefix (e.g. "data:image/jpeg;base64,")
        const base64Data = base64DataWithPrefix.split(',')[1];
        
        try {
          const mimeType = file.type || 'image/jpeg';
          const result = await extractProfessionalsFromImage(base64Data, mimeType);
          if (result && result.length > 0) {
            deduplicateAndAdd(result);
          } else {
            alert("No professionals could be identified from the image.");
          }
        } catch (error: any) {
          alert('Extraction failed: ' + error.message);
        } finally {
          setIsExtracting(false);
          if (e.target) e.target.value = '';
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      setIsExtracting(false);
      console.error(err);
      alert('Error reading the file.');
    }
  };

  const removeContact = (id: string) => {
    saveContacts(contacts.filter(c => c.id !== id));
  };

  const exportToCSV = () => {
    if (filteredContacts.length === 0) return;

    const headers = ['Name', 'Role', 'Specialty', 'Hospital'];
    const rows = filteredContacts.map(c => [
      `"${c.name.replace(/"/g, '""')}"`,
      `"${c.role.replace(/"/g, '""')}"`,
      `"${c.specialty.replace(/"/g, '""')}"`,
      `"${c.hospital.replace(/"/g, '""')}"`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = 'med_contacts.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const filteredContacts = useMemo(() => {
    let result = contacts.filter(c => {
      const matchSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          c.specialty.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          c.role.toLowerCase().includes(searchQuery.toLowerCase());
      const matchRole = roleFilter === '' || c.role === roleFilter;
      const matchSpecialty = specialtyFilter === '' || c.specialty === specialtyFilter;
      const matchHospital = hospitalFilter === '' || c.hospital === hospitalFilter;
      return matchSearch && matchRole && matchSpecialty && matchHospital;
    });

    result.sort((a, b) => {
      const valA = (a[sortBy] as string).toLowerCase();
      const valB = (b[sortBy] as string).toLowerCase();
      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [contacts, searchQuery, roleFilter, specialtyFilter, hospitalFilter, sortBy, sortOrder]);

  const uniqueRoles = useMemo(() => Array.from(new Set(contacts.map(c => c.role))).sort(), [contacts]);
  const uniqueSpecialties = useMemo(() => Array.from(new Set(contacts.map(c => c.specialty))).sort(), [contacts]);
  const uniqueHospitals = useMemo(() => Array.from(new Set(contacts.map(c => c.hospital))).sort(), [contacts]);

  return (
    <div className="min-h-screen max-w-3xl mx-auto p-4 sm:p-6 pb-20">
      
      <header className="mb-8">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <Hospital className="w-5 h-5" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">MedContacts</h1>
        </div>
        <p className="text-gray-500 text-sm mt-1">Capture and organize professional connections.</p>
      </header>

      {/* Action Area */}
      <section className="mb-8 card p-5 sm:p-6 text-center border border-gray-100">
        <h2 className="text-base font-medium text-gray-800 mb-4">Add Professionals via Image</h2>
        
        <div className="mb-5">
          <select
            value={selectedHospital}
            onChange={(e) => setSelectedHospital(e.target.value)}
            className="w-full sm:w-1/2 mx-auto px-4 py-2 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-700 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-medium"
          >
            <option value="KFH SJ">🏥 Target Hospital: KFH SJ</option>
            <option value="KFH SC">🏥 Target Hospital: KFH SC</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3 max-w-[240px] mx-auto">
          <button 
            onClick={() => cameraInputRef.current?.click()}
            disabled={isExtracting}
            className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl transition-colors disabled:opacity-50"
          >
            <Camera className="w-5 h-5" />
            <span className="text-xs font-semibold">Camera</span>
          </button>
          
          <button 
            onClick={() => fileInputRef.current?.click()}
            disabled={isExtracting}
            className="flex flex-col items-center justify-center gap-1.5 py-3 px-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl transition-colors disabled:opacity-50"
          >
            <ImageUp className="w-5 h-5" />
            <span className="text-xs font-semibold">Upload</span>
          </button>
          
          <input 
            type="file" 
            accept="image/*" 
            capture="environment" 
            ref={cameraInputRef} 
            className="hidden" 
            onChange={handleFileUpload}
          />
          <input 
            type="file" 
            accept="image/*" 
            ref={fileInputRef} 
            className="hidden" 
            onChange={handleFileUpload}
          />
        </div>

        {isExtracting && (
          <div className="mt-6 flex flex-col items-center">
            <Loader2 className="w-5 h-5 text-gray-400 animate-spin mb-2" />
            <p className="text-sm text-gray-500 animate-pulse">Extracting list from image...</p>
          </div>
        )}
      </section>

      {/* Filters */}
      <section className="mb-6 flex flex-col gap-3">
        <div className="relative">
          <Search className="w-5 h-5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input 
            type="text"
            placeholder="Search name, role, or specialty..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-white border border-gray-200 rounded-xl outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all text-sm"
          />
        </div>
        
        <div className="grid grid-cols-3 gap-3">
          <select 
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm text-gray-700 appearance-none shadow-sm"
          >
            <option value="">All Roles</option>
            {uniqueRoles.map(r => <option key={r} value={r}>{r}</option>)}
          </select>
          
          <select 
            value={specialtyFilter}
            onChange={(e) => setSpecialtyFilter(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm text-gray-700 appearance-none shadow-sm"
          >
            <option value="">All Specialties</option>
            {uniqueSpecialties.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          
          <select 
            value={hospitalFilter}
            onChange={(e) => setHospitalFilter(e.target.value)}
            className="w-full px-3 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm text-gray-700 appearance-none shadow-sm"
          >
            <option value="">All Hospitals</option>
            {uniqueHospitals.map(h => <option key={h} value={h}>{h}</option>)}
          </select>
        </div>

        <div className="flex gap-3">
          <select 
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'role' | 'specialty')}
            className="flex-1 px-3 py-2.5 bg-white border border-gray-200 rounded-xl outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 text-sm text-gray-700 appearance-none shadow-sm"
          >
            <option value="name">Sort by Name</option>
            <option value="role">Sort by Role</option>
            <option value="specialty">Sort by Specialty</option>
          </select>
          
          <button 
            type="button"
            onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
            className="px-4 py-2.5 bg-white border border-gray-200 rounded-xl text-gray-600 shadow-sm flex items-center justify-center hover:bg-gray-50 transition-colors shrink-0 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            title={sortOrder === 'asc' ? "Sort Descending" : "Sort Ascending"}
          >
            {sortOrder === 'asc' ? <ArrowUp className="w-5 h-5" /> : <ArrowDown className="w-5 h-5" />}
          </button>
        </div>
      </section>

      {/* Results */}
      <section>
        <div className="flex justify-between items-center mb-3 px-1">
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
            Saved Contacts ({filteredContacts.length})
          </h3>
          {filteredContacts.length > 0 && (
            <button
              onClick={exportToCSV}
              className="flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:text-blue-800 transition-colors bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          )}
        </div>
        
        {filteredContacts.length === 0 ? (
          <div className="text-center py-12 px-4 border-2 border-dashed border-gray-200 rounded-2xl bg-gray-50">
            <UserPlus className="w-8 h-8 text-gray-300 mx-auto mb-3" />
            <p className="text-gray-500 text-sm">No contacts found.</p>
            {contacts.length === 0 && (
              <p className="text-gray-400 text-xs mt-1">Upload an image of a roster to begin extracting.</p>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredContacts.map(contact => (
              <div key={contact.id} className="card p-4 flex justify-between items-start border border-gray-100 hover:border-blue-100 transition-colors group">
                <div>
                  <h4 className="font-semibold text-gray-900 leading-tight flex items-baseline gap-2">
                    {contact.name}
                  </h4>
                  <div className="mt-1 flex flex-col sm:flex-row sm:items-center sm:gap-2 text-sm">
                    <span className="font-medium text-blue-700 tracking-tight">{contact.role}</span>
                    <span className="hidden sm:inline text-gray-300">•</span>
                    <span className="text-gray-500">{contact.specialty}</span>
                    <span className="hidden sm:inline text-gray-300">•</span>
                    <span className="text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md text-xs font-medium">{contact.hospital}</span>
                  </div>
                </div>
                <button 
                  onClick={() => removeContact(contact.id)}
                  className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors opacity-100 sm:opacity-0 group-hover:opacity-100 flex-shrink-0"
                  title="Remove contact"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

    </div>
  );
}
