document.addEventListener('DOMContentLoaded', () => {
    const $ = id => document.getElementById(id);
    const qs = sel => document.querySelector(sel);

    const chatMessages = $('chatMessages'),
          messageForm = $('messageForm'),
          messageInput = $('messageInput'),
          roomList = qs('.room-list'),
          currentRoomName = qs('.current-room-name'),
          joinRoomBtn = $('joinRoomBtn'),
          createRoomSubmit = $('createRoomSubmit'),
          searchForm = $('searchForm'),
          roomInfoContent = qs('.room-info-content'),
          roomMembers = $('roomMembers'),
          leaveRoomBtn = $('leaveRoomBtn');

    const socket = io();
    let currentRoom = null, isRoomMember = false;
    const notifications = {}, userColors = {};

    const on = (el, evt, fn) => el?.addEventListener(evt, fn);

    const init = () => {
        on(messageForm, 'submit', sendMessage);
        on(roomList, 'click', handleRoomSelection);
        on(joinRoomBtn, 'click', joinRoom);
        on(createRoomSubmit, 'click', createRoom);
        on(searchForm, 'submit', searchMessages);
        on(leaveRoomBtn, 'click', leaveRoom);
        socketListeners();
    };

    const socketListeners = () => {
        socket.on('connect', () => socket.emit('userConnected', currentUser));
        socket.on('message', msg => {
            currentRoom === msg.room ? (appendMessage(msg), scrollToBottom()) : updateNotificationCount(msg.room);
            if (msg.content.includes(`@${currentUser.username}`) && msg.sender.username !== currentUser.username)
                showNotification('You were mentioned', `${msg.sender.username} mentioned you in ${msg.roomName}`);
        });
        socket.on('userJoined', d => currentRoom === d.roomId && (appendSystemMessage(`${d.username} joined the room`), updateRoomMembers(d.roomId)));
        socket.on('userLeft', d => currentRoom === d.roomId && (appendSystemMessage(`${d.username} left the room`), updateRoomMembers(d.roomId)));
        socket.on('roomCreated', addRoomToList);
        socket.on('roomDeleted', id => {
            qs(`.room-item[data-room-id="${id}"]`)?.remove();
            if (currentRoom === id) resetChatArea();
        });
    };

    const handleRoomSelection = e => {
        const room = e.target.closest('.room-item');
        if (!room) return;
        document.querySelectorAll('.room-item').forEach(i => i.classList.remove('active'));
        room.classList.add('active');
        const { roomId, roomName } = room.dataset;
        room.querySelector('.room-notification').classList.add('d-none');
        loadRoom(roomId, roomName);
    };

    const loadRoom = async (roomId, roomName) => {
        currentRoom = roomId;
        currentRoomName.textContent = roomName;
        isRoomMember = currentUser.joinedRooms.includes(roomId);
        chatMessages.innerHTML = '';

        messageForm.classList.toggle('d-none', !isRoomMember);
        joinRoomBtn.classList.toggle('d-none', isRoomMember);
        messageInput.disabled = !isRoomMember;
        $('sendButton').disabled = !isRoomMember;

        try {
            if (isRoomMember) {
                const res = await fetch(`/api/messages/room/${roomId}`);
                const { messages } = await res.json();
                messages?.length ? messages.forEach(appendMessage) : appendSystemMessage('No messages yet.');
                scrollToBottom();
            } else {
                appendSystemMessage('Join the room to send messages');
            }
            updateRoomInfo(roomId);
            socket.emit('joinRoom', { roomId, roomName });
        } catch {
            appendSystemMessage('Failed to load room messages.');
        }
    };

    const sendMessage = async e => {
        e.preventDefault();
        const content = messageInput.value.trim();
        if (!content || !currentRoom) return;

        try {
            const res = await fetch('/api/messages', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ content, roomId: currentRoom })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            messageInput.value = '';
        } catch {
            appendSystemMessage('Failed to send message.');
        }
    };

    const joinRoom = async () => {
        if (!currentRoom) return;
        try {
            const res = await fetch(`/api/rooms/${currentRoom}/join`, { method: 'POST' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            currentUser.joinedRooms.push(currentRoom);
            loadRoom(currentRoom, currentRoomName.textContent);
        } catch {
            appendSystemMessage('Failed to join room.');
        }
    };

    const leaveRoom = async () => {
        if (!currentRoom) return;
        try {
            const res = await fetch(`/api/rooms/${currentRoom}/leave`, { method: 'POST' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            currentUser.joinedRooms = currentUser.joinedRooms.filter(id => id !== currentRoom);
            loadRoom(currentRoom, currentRoomName.textContent);
            bootstrap.Modal.getInstance($('roomInfoModal')).hide();
        } catch {
            appendSystemMessage('Failed to leave room.');
        }
    };

    const createRoom = async () => {
        if (!currentUser.isAdmin) return;
        const name = $('roomName').value.trim();
        const description = $('roomDescription').value.trim();
        const error = $('createRoomError');
        if (!name || !description) return (error.textContent = 'Please fill all fields', error.classList.remove('d-none'));

        try {
            error.classList.add('d-none');
            const res = await fetch('/api/rooms', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, description })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error);
            bootstrap.Modal.getInstance($('createRoomModal')).hide();
            $('createRoomForm').reset();
        } catch (e) {
            error.textContent = e.message;
            error.classList.remove('d-none');
        }
    };

    const searchMessages = async e => {
        e.preventDefault();
        const query = $('searchQuery').value.trim();
        const currentOnly = $('currentRoomOnly').checked;
        const results = $('searchResults');
        const noResults = $('noResultsMessage');
        if (!query) return;

        try {
            let url = `/api/messages/search?query=${encodeURIComponent(query)}`;
            if (currentOnly && currentRoom) url += `&roomId=${currentRoom}`;
            const res = await fetch(url);
            const { messages } = await res.json();
            results.innerHTML = '';
            if (messages?.length) {
                noResults.classList.add('d-none');
                messages.forEach(msg => {
                    const date = new Date(msg.createdAt).toLocaleString();
                    const roomInfo = currentOnly ? '' : `<div class="small text-muted">Room: ${msg.room.name}</div>`;
                    results.innerHTML += `
                        <div class="list-group-item">
                            <div class="d-flex justify-content-between"><strong>${msg.sender.username}</strong><span class="small text-muted">${date}</span></div>
                            <div>${highlightQuery(msg.content, query)}</div>${roomInfo}
                        </div>`;
                });
            } else noResults.classList.remove('d-none');
        } catch {
            results.innerHTML = `<div class="alert alert-danger">Search failed.</div>`;
        }
    };

    const updateRoomInfo = async roomId => {
        try {
            const res = await fetch(`/api/rooms/${roomId}`);
            const { room } = await res.json();
            roomInfoContent.innerHTML = `
                <h5>${room.name}</h5><p>${room.description}</p>
                <div class="small text-muted">Created by: ${room.createdBy.username}</div>
                <div class="small text-muted">Members: ${room.members.length}</div>`;
            const list = qs('.member-list');
            roomMembers.innerHTML = room.members.map(m => `
                <li class="list-group-item d-flex justify-content-between align-items-center">
                    ${m.username} ${m.username === currentUser.username ? '<span class="badge bg-primary">You</span>' : ''}
                </li>`).join('');
            list.classList.toggle('d-none', room.members.length === 0);
            leaveRoomBtn.classList.toggle('d-none', !isRoomMember);
        } catch {
            roomInfoContent.innerHTML = `<div class="alert alert-danger">Failed to load room info</div>`;
        }
    };

    const addRoomToList = room => {
        const el = document.createElement('button');
        el.className = 'list-group-item list-group-item-action room-item';
        el.dataset.roomId = room._id;
        el.dataset.roomName = room.name;
        el.innerHTML = `
            <div class="d-flex justify-content-between align-items-center">
                <span>${room.name}</span>
                <span class="badge bg-primary rounded-pill room-notification d-none">0</span>
            </div>
            <small class="text-muted">${room.description}</small>`;
        roomList.appendChild(el);
    };

    const appendMessage = msg => {
        const isSelf = msg.sender._id === currentUser.id || msg.sender.id === currentUser.id;
        const date = new Date(msg.createdAt).toLocaleString();
        const username = msg.sender.username;
        userColors[username] ||= getRandomColor();
        const el = document.createElement('div');
        el.className = `message ${isSelf ? 'message-self align-self-end' : 'message-other align-self-start'} mb-2`;
        el.innerHTML = `
            <div class="message-header">
                <span class="message-sender" style="color: ${userColors[username]}">${username}</span>
                <small class="message-time">${date}</small>
            </div>
            <div class="message-content">${formatMessageContent(msg.content)}</div>`;
        chatMessages.appendChild(el);
    };

    const appendSystemMessage = text => {
        chatMessages.innerHTML += `<div class="system-message text-center my-2"><div class="text-muted small">${text}</div></div>`;
    };

    const updateNotificationCount = roomId => {
        const badge = qs(`.room-item[data-room-id="${roomId}"] .room-notification`);
        notifications[roomId] = (notifications[roomId] || 0) + 1;
        badge.textContent = notifications[roomId];
        badge.classList.remove('d-none');
    };

    const formatMessageContent = content => content.replace(/@(\w+)/g, (_, user) =>
        `<span class="${user === currentUser.username ? 'mention-self' : 'mention-other'}">@${user}</span>`);

    const highlightQuery = (text, query) => text.replace(new RegExp(`(${query})`, 'gi'), '<mark>$1</mark>');

    const getRandomColor = () => ['#FF6B6B','#4ECDC4','#45B7D1','#FFA5A5','#A3D39C','#7DCEA0','#F9E79F','#F5B041','#85C1E9','#BB8FCE']
        [Math.floor(Math.random() * 10)];

    const resetChatArea = () => {
        currentRoom = null;
        isRoomMember = false;
        currentRoomName.textContent = 'Select a room';
        messageForm.classList.add('d-none');
        joinRoomBtn.classList.add('d-none');
        chatMessages.innerHTML = `<div class="text-center my-5"><i class="bi bi-chat-dots" style="font-size: 3rem;"></i><p class="mt-3">Select a room to start chatting</p></div>`;
    };

    const scrollToBottom = () => chatMessages.scrollTop = chatMessages.scrollHeight;

    init();
});
