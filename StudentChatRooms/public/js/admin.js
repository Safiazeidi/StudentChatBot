document.addEventListener('DOMContentLoaded', () => {
    const $ = id => document.getElementById(id);
    const ELS = {
        totalUsers: $('totalUsers'), totalRooms: $('totalRooms'), totalMessages: $('totalMessages'),
        adminUsers: $('adminUsers'), roomsTable: $('roomsTable'), usersTable: $('usersTable'),
        latestUsers: $('latestUsers'), activeRooms: $('activeRooms'), createRoomBtn: $('createRoomSubmit'),
        editUserBtn: $('editUserSubmit'), confirmDeleteBtn: $('confirmDeleteBtn')
    };

    const truncate = (txt, len) => txt.length <= len ? txt : txt.substr(0, len) + '...';
    const showToast = msg => {
        const div = document.createElement('div');
        div.className = 'position-fixed bottom-0 end-0 p-3';
        div.style.zIndex = '11';
        div.innerHTML = `
            <div class="toast" role="alert" aria-live="assertive" aria-atomic="true">
                <div class="toast-header bg-danger text-white">
                    <strong class="me-auto">Error</strong>
                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="toast"></button>
                </div>
                <div class="toast-body">${msg}</div>
            </div>`;
        document.body.appendChild(div);
        const toast = new bootstrap.Toast(div.querySelector('.toast'));
        toast.show();
        toast._element.addEventListener('hidden.bs.toast', () => div.remove());
    };

    const fetchData = async (url, method = 'GET', body = null) => {
        const options = { method, headers: { 'Content-Type': 'application/json' } };
        if (body) options.body = JSON.stringify(body);
        const res = await fetch(url, options);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unknown error');
        return data;
    };

    const renderList = (container, items, renderFn, emptyMsg) => {
        container.innerHTML = items.length ? items.map(renderFn).join('') : `<li class="list-group-item">${emptyMsg}</li>`;
    };

    const renderTable = (container, items, headersFn, emptyMsg, noDataElId) => {
        if (!items.length) {
            container.innerHTML = `<tr><td colspan="4" class="text-center">${emptyMsg}</td></tr>`;
            $(noDataElId)?.classList.remove('d-none');
        } else {
            container.innerHTML = items.map(headersFn).join('');
            $(noDataElId)?.classList.add('d-none');
        }
    };

    const showDeleteModal = (type, id, msg) => {
        $('deleteItemType').value = type;
        $('deleteItemId').value = id;
        $('deleteConfirmText').textContent = msg;
        new bootstrap.Modal($('deleteConfirmModal')).show();
    };

    const handleDelete = async () => {
        const type = $('deleteItemType').value;
        const id = $('deleteItemId').value;
        try {
            await fetchData(`/api/${type === 'room' ? 'rooms' : 'admin/users'}/${id}`, 'DELETE');
            new bootstrap.Modal($('deleteConfirmModal')).hide();
            (type === 'room' ? fetchRooms : fetchUsers)();
            fetchSystemStats();
        } catch (e) {
            showToast(`Failed to delete ${type}. ${e.message}`);
        }
    };

    const createRoom = async () => {
        const name = $('roomName').value.trim(), desc = $('roomDescription').value.trim();
        const err = $('createRoomError');
        if (!name || !desc) return err.textContent = 'Please fill all fields', err.classList.remove('d-none');
        try {
            err.classList.add('d-none');
            await fetchData('/api/rooms', 'POST', { name, description: desc });
            bootstrap.Modal.getInstance($('createRoomModal')).hide();
            $('createRoomForm').reset();
            fetchRooms(); fetchSystemStats();
        } catch (e) {
            err.textContent = e.message;
            err.classList.remove('d-none');
        }
    };

    const openEditUserModal = async id => {
        try {
            const user = (await fetchData('/api/admin/users')).users.find(u => u._id === id);
            if (!user) throw new Error('User not found');
            $('editUserId').value = user._id;
            $('editUsername').value = user.username;
            $('editEmail').value = user.email;
            $('editIsAdmin').checked = user.isAdmin;
            new bootstrap.Modal($('editUserModal')).show();
        } catch {
            showToast('Failed to load user data');
        }
    };

    const updateUser = async () => {
        const id = $('editUserId').value, isAdmin = $('editIsAdmin').checked, err = $('editUserError');
        try {
            err.classList.add('d-none');
            await fetchData(`/api/admin/users/${id}`, 'PUT', { isAdmin });
            bootstrap.Modal.getInstance($('editUserModal')).hide();
            fetchUsers(); fetchSystemStats();
        } catch (e) {
            err.textContent = e.message;
            err.classList.remove('d-none');
        }
    };

    const fetchSystemStats = async () => {
        try {
            const { stats, latestUsers, mostActiveRooms } = await fetchData('/api/admin/stats');
            ELS.totalUsers.textContent = stats.totalUsers;
            ELS.totalRooms.textContent = stats.totalRooms;
            ELS.totalMessages.textContent = stats.totalMessages;
            ELS.adminUsers.textContent = stats.adminUsers;
            renderList(ELS.latestUsers, latestUsers, u =>
                `<li class="list-group-item d-flex justify-content-between align-items-center"><span>${u.username}</span><small class="text-muted">${new Date(u.createdAt).toLocaleString()}</small></li>`, 'No users found');
            renderList(ELS.activeRooms, mostActiveRooms, r =>
                `<li class="list-group-item d-flex justify-content-between align-items-center"><span>${r.name}</span><span class="badge bg-primary rounded-pill">${r.messageCount} messages</span></li>`, 'No active rooms');
            fetchRooms(); fetchUsers();
        } catch {
            showToast('Failed to load system stats. Please refresh the page.');
        }
    };

    const fetchRooms = async () => {
        try {
            const { rooms } = await fetchData('/api/rooms');
            renderTable(ELS.roomsTable, rooms, room => `
                <tr>
                    <td>${room.name}</td>
                    <td>${truncate(room.description, 30)}</td>
                    <td>${room.members?.length || 0}</td>
                    <td>
                        <button class="btn btn-sm btn-danger delete-room-btn" data-id="${room._id}" data-name="${room.name}">
                            <i class="bi bi-trash"></i>
                        </button>
                    </td>
                </tr>`, 'No rooms available', 'noRoomsMessage');
            document.querySelectorAll('.delete-room-btn').forEach(btn =>
                btn.addEventListener('click', () => showDeleteModal('room', btn.dataset.id, `Delete room "${btn.dataset.name}"?`)));
        } catch {
            ELS.roomsTable.innerHTML = `<tr><td colspan="4" class="text-center text-danger">Failed to load rooms</td></tr>`;
        }
    };

    const fetchUsers = async () => {
        try {
            const { users } = await fetchData('/api/admin/users');
            renderTable(ELS.usersTable, users, u => {
                const badge = `<span class="badge ${u.isAdmin ? 'bg-info' : 'bg-secondary'}">${u.isAdmin ? 'Admin' : 'User'}</span>`;
                const isSelf = u._id === currentUser.id;
                const buttons = isSelf ?
                    `<button class="btn btn-sm btn-secondary" disabled><i class="bi bi-pencil"></i></button>
                     <button class="btn btn-sm btn-secondary" disabled><i class="bi bi-trash"></i></button>` :
                    `<button class="btn btn-sm btn-info edit-user-btn" data-id="${u._id}"><i class="bi bi-pencil"></i></button>
                     <button class="btn btn-sm btn-danger delete-user-btn" data-id="${u._id}" data-name="${u.username}"><i class="bi bi-trash"></i></button>`;
                return `<tr><td>${u.username}</td><td>${u.email}</td><td>${badge}</td><td>${buttons}</td></tr>`;
            }, 'No users available', 'noUsersMessage');
            document.querySelectorAll('.edit-user-btn').forEach(btn =>
                btn.addEventListener('click', () => openEditUserModal(btn.dataset.id)));
            document.querySelectorAll('.delete-user-btn').forEach(btn =>
                btn.addEventListener('click', () => showDeleteModal('user', btn.dataset.id, `Delete user "${btn.dataset.name}"?`)));
        } catch {
            ELS.usersTable.innerHTML = `<tr><td colspan="4" class="text-center text-danger">Failed to load users</td></tr>`;
        }
    };

    // Init
    if (ELS.createRoomBtn) ELS.createRoomBtn.addEventListener('click', createRoom);
    if (ELS.editUserBtn) ELS.editUserBtn.addEventListener('click', updateUser);
    if (ELS.confirmDeleteBtn) ELS.confirmDeleteBtn.addEventListener('click', handleDelete);
    fetchSystemStats();
});
