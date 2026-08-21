 let transacciones = JSON.parse(localStorage.getItem('transacciones')) || [];
    let recognition = null;
    let escuchando = false;
    let origenVozActual = 'chat';

    document.addEventListener('DOMContentLoaded', () => {
      const hoy = new Date();
      const mesActual = hoy.toISOString().slice(0, 7);
      document.getElementById('filter-month').value = mesActual;

      actualizarMetricas();
      inicializarVoz();
      verificarEstadoNotificaciones();
      setInterval(verificarDeudasYNotificar, 30000); 
    });

    function mostrarIA() {
      document.getElementById('welcome-view').classList.add('hidden');
      document.getElementById('ai-view').classList.remove('hidden');
      actualizarMetricas();
      verificarDeudasYNotificar(true);
    }

    function volverInicio() {
      document.getElementById('ai-view').classList.add('hidden');
      document.getElementById('welcome-view').classList.remove('hidden');
    }

    function verificarEstadoNotificaciones() {
      const btn = document.getElementById('btn-notify');
      if (!("Notification" in window)) {
        btn.style.display = 'none';
      } else if (Notification.permission === "granted") {
        btn.innerHTML = "🔔 Alertas Activas";
        btn.style.borderColor = "#22c55e";
        btn.style.color = "#22c55e";
      }
    }

    function solicitarPermisoNotificaciones() {
      if (!("Notification" in window)) {
        alert("Tu navegador no soporta notificaciones de escritorio.");
        return;
      }
      Notification.requestPermission().then(permission => {
        verificarEstadoNotificaciones();
        if (permission === "granted") {
          new Notification("Control de Gastos", {
            body: "¡Notificaciones activadas con éxito! Te avisaremos cuando tengas cuotas por pagar.",
            icon: "💳"
          });
        }
      });
    }

    function enviarNotificacionPush(titulo, mensaje) {
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification(titulo, { body: mensaje });
      }
    }

    function verificarDeudasYNotificar(mostrarEnChat = false) {
      const hoy = new Date();
      hoy.setHours(0,0,0,0);

      const porPagar = transacciones.filter(t => t.tipo === 'gasto' && !t.pagado);
      let vencidas = [];
      let porVencerHoy = [];

      porPagar.forEach(d => {
        const fecha = new Date(d.fecha);
        fecha.setHours(0,0,0,0);
        if (fecha < hoy) vencidas.push(d);
        else if (fecha.getTime() === hoy.getTime()) porVencerHoy.push(d);
      });

      if (vencidas.length > 0 || porVencerHoy.length > 0) {
        let textoNotif = "";
        if (vencidas.length > 0) textoNotif += `Tienes ${vencidas.length} cuota(s) vencida(s). `;
        if (porVencerHoy.length > 0) textoNotif += `Tienes ${porVencerHoy.length} cuota(s) que vencen HOY.`;

        enviarNotificacionPush("⚠️ Recordatorio de Pago", textoNotif);

        if (mostrarEnChat) {
          const chatBox = document.getElementById('chat-box');
          const aiMsg = document.createElement('div');
          aiMsg.className = 'message ai';
          aiMsg.innerHTML = `<b>Luis:</b> 🚨 <b>¡Atención con tus pagos!</b><br>${textoNotif}<br>Escribe o presiona <b>"💳 Pagar"</b> para marcarlas.`;
          chatBox.appendChild(aiMsg);
          chatBox.scrollTop = chatBox.scrollHeight;
        }
      }
    }

    function borrarChat() {
      const chatBox = document.getElementById('chat-box');
      chatBox.innerHTML = '';
      
      const aiMsg = document.createElement('div');
      aiMsg.className = 'message ai';
      aiMsg.innerHTML = `<b>Luis:</b> ¡Chat limpio! ¿En qué te puedo ayudar hoy?`;
      chatBox.appendChild(aiMsg);
    }

    function inicializarVoz() {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      
      if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.lang = 'es-ES';
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => {
          escuchando = true;
          const targetBtn = origenVozActual === 'chat' 
            ? document.getElementById('mic-btn') 
            : document.getElementById('modal-mic-btn');

          targetBtn.classList.add('recording');
          targetBtn.innerHTML = '🛑';
          
          if (origenVozActual === 'chat') {
            document.getElementById('user-input').placeholder = "Escuchando...";
          } else {
            document.getElementById('reg-desc').placeholder = "Escuchando...";
          }
        };

        recognition.onresult = (event) => {
          const textoDictado = event.results[0][0].transcript;
          
          if (origenVozActual === 'chat') {
            document.getElementById('user-input').value = textoDictado;
            enviarConsulta();
          } else {
            procesarDictadoModal(textoDictado);
          }
        };

        recognition.onerror = () => detenerVoz();
        recognition.onend = () => detenerVoz();
      } else {
        document.getElementById('mic-btn').style.display = 'none';
        document.getElementById('modal-mic-btn').style.display = 'none';
      }
    }

    function toggleReconocimientoVoz(origen = 'chat') {
      if (!recognition) return;
      origenVozActual = origen;

      if (escuchando) {
        recognition.stop();
      } else {
        recognition.start();
      }
    }

    function detenerVoz() {
      escuchando = false;
      const btnChat = document.getElementById('mic-btn');
      const btnModal = document.getElementById('modal-mic-btn');

      btnChat.classList.remove('recording');
      btnChat.innerHTML = '🎙️';
      document.getElementById('user-input').placeholder = "Escribe 'pagar cuota', 'gasto'...";

      btnModal.classList.remove('recording');
      btnModal.innerHTML = '🎙️';
      document.getElementById('reg-desc').placeholder = "Ej: Zapatos, Sueldo...";
    }

    function procesarDictadoModal(texto) {
      const numeros = texto.match(/\d+(?:[\.,]\d+)?/g);
      
      if (numeros && numeros.length > 0) {
        const montoEncontrado = parseFloat(numeros[0].replace(',', '.'));
        document.getElementById('reg-monto').value = montoEncontrado;

        let conceptoLimpio = texto.replace(numeros[0], '').replace(/dólares|dolares|pesos|bolívares|bolivares/gi, '').trim();
        document.getElementById('reg-desc').value = conceptoLimpio.charAt(0).toUpperCase() + conceptoLimpio.slice(1);
      } else {
        document.getElementById('reg-desc').value = texto.charAt(0).toUpperCase() + texto.slice(1);
      }
    }

    function abrirModalRegistro(tipo) {
      const modal = document.getElementById('register-modal');
      const titulo = document.getElementById('reg-title');
      const grupoFinanciado = document.getElementById('group-financiado');
      
      document.getElementById('reg-categoria').value = tipo;
      document.getElementById('reg-desc').value = '';
      document.getElementById('reg-monto').value = '';
      document.getElementById('reg-fecha').value = ''; 

      if (tipo === 'ingreso') {
        titulo.textContent = '💵 Nuevo Ingreso';
        grupoFinanciado.classList.add('hidden');
      } else if (tipo === 'gasto') {
        titulo.textContent = '💸 Gasto de Contado';
        grupoFinanciado.classList.add('hidden');
      } else if (tipo === 'financiado') {
        titulo.textContent = '💳 Compra Financiada';
        grupoFinanciado.classList.remove('hidden');
      }

      modal.classList.remove('hidden');
    }

    function cerrarModalRegistro() {
      if (escuchando) recognition.stop();
      document.getElementById('register-modal').classList.add('hidden');
    }

    function guardarNuevoRegistro() {
      const categoria = document.getElementById('reg-categoria').value;
      const desc = document.getElementById('reg-desc').value.trim();
      const monto = parseFloat(document.getElementById('reg-monto').value);
      const fechaInput = document.getElementById('reg-fecha').value;

      if (!desc || isNaN(monto) || monto <= 0) {
        alert('Por favor, ingresa una descripción y un monto válido.');
        return;
      }

      if (categoria === 'financiado') {
        const cuotas = parseInt(document.getElementById('reg-cuotas').value) || 1;
        const dias = parseInt(document.getElementById('reg-dias').value) || 14;

        let fechaBase = new Date();
        fechaBase.setHours(0, 0, 0, 0);

        for (let i = 0; i < cuotas; i++) {
          let fechaPago = new Date(fechaBase);

          if (fechaInput) {
            let fechaManual = new Date(fechaInput + 'T00:00:00');
            fechaPago.setDate(fechaManual.getDate() + (i * dias));
          } else {
            fechaPago.setDate(fechaBase.getDate() + ((i + 1) * dias));
          }

          transacciones.push({
            tipo: 'gasto',
            desc: `${desc} (Cuota ${i + 1}/${cuotas})`,
            monto: monto,
            fecha: fechaPago,
            pagado: false
          });
        }
      } else {
        let fechaGasto;
        if (fechaInput) {
          fechaGasto = new Date(fechaInput + 'T00:00:00');
        } else {
          fechaGasto = new Date();
          fechaGasto.setHours(0, 0, 0, 0);
        }

        transacciones.push({
          tipo: categoria,
          desc: desc,
          monto: monto,
          fecha: fechaGasto,
          pagado: categoria === 'ingreso'
        });
      }

      localStorage.setItem('transacciones', JSON.stringify(transacciones));
      actualizarMetricas();
      cerrarModalRegistro();

      const chatBox = document.getElementById('chat-box');
      const aiMsg = document.createElement('div');
      aiMsg.className = 'message ai';
      aiMsg.innerHTML = `<b>Luis:</b> ¡Listo! He registrado <b>"${desc}"</b> correctamente.`;
      chatBox.appendChild(aiMsg);
      chatBox.scrollTop = chatBox.scrollHeight;
    }

    function abrirModalResumen() {
      const selectAll = document.getElementById('select-all');
      if(selectAll) selectAll.checked = false;
      renderizarResumen();
      document.getElementById('summary-modal').classList.remove('hidden');
    }

    function cerrarModalResumen() {
      document.getElementById('summary-modal').classList.add('hidden');
    }

    function alCambiarFiltroMes() {
      actualizarMetricas();
      renderizarResumen();
    }

    function limpiarFiltroMes() {
      document.getElementById('filter-month').value = '';
      actualizarMetricas();
      renderizarResumen();
    }

    function renderizarResumen() {
      const tbody = document.getElementById('summary-table-body');
      tbody.innerHTML = '';

      const mesFiltro = document.getElementById('filter-month').value;

      const registrosFiltrados = transacciones.filter(t => {
        if (!mesFiltro) return true;
        const fechaTransaccion = new Date(t.fecha).toISOString().slice(0, 7);
        return fechaTransaccion === mesFiltro;
      });

      if (registrosFiltrados.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 1rem;">Sin registros para este período.</td></tr>`;
      } else {
        registrosFiltrados.forEach((t) => {
          const indexReal = transacciones.indexOf(t);
          const fechaObj = new Date(t.fecha);
          const fechaFormateada = fechaObj.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: '2-digit' });
          const badgeClass = t.tipo === 'ingreso' ? 'badge-ingreso' : 'badge-gasto';
          const rowClass = t.pagado ? 'row-paid' : '';

          const btnEstado = t.pagado 
            ? `<button class="btn-action btn-status-paid" onclick="toggleEstadoPago(${indexReal})">✅</button>`
            : `<button class="btn-action btn-status-pending" onclick="toggleEstadoPago(${indexReal})">⏳</button>`;
          
          tbody.innerHTML += `
            <tr class="${rowClass}">
              <td style="text-align: center;">
                <input type="checkbox" class="row-checkbox" value="${indexReal}">
              </td>
              <td>${fechaFormateada}</td>
              <td><span class="${badgeClass}">${t.tipo.substr(0,1).toUpperCase()}</span></td>
              <td>${t.desc}</td>
              <td style="font-weight: bold;">$${t.monto.toFixed(2)}</td>
              <td style="text-align: center;">
                ${btnEstado}
                <button class="btn-action btn-edit" onclick="abrirModalEditar(${indexReal})">✏️</button>
                <button class="btn-action btn-delete" onclick="eliminarRegistro(${indexReal})">🗑️</button>
              </td>
            </tr>
          `;
        });
      }
    }

    function toggleEstadoPago(index) {
      transacciones[index].pagado = !transacciones[index].pagado;
      localStorage.setItem('transacciones', JSON.stringify(transacciones));
      actualizarMetricas();
      if (!document.getElementById('summary-modal').classList.contains('hidden')) {
        renderizarResumen();
      }
    }

    function pagarDesdeChat(index, btnElem) {
      transacciones[index].pagado = true;
      localStorage.setItem('transacciones', JSON.stringify(transacciones));
      actualizarMetricas();

      if (btnElem) {
        const itemContainer = btnElem.closest('.chat-debt-item');
        if (itemContainer) {
          itemContainer.style.opacity = '0.5';
          btnElem.className = 'btn-action btn-status-paid';
          btnElem.innerHTML = '✅ Pagado';
          btnElem.disabled = true;
        }
      }

      const chatBox = document.getElementById('chat-box');
      const aiMsg = document.createElement('div');
      aiMsg.className = 'message ai';
      aiMsg.innerHTML = `<b>Luis:</b> ¡Excelente! Marqué como pagada <b>"${transacciones[index].desc}"</b> por $${transacciones[index].monto.toFixed(2)}.`;
      chatBox.appendChild(aiMsg);
      chatBox.scrollTop = chatBox.scrollHeight;
    }

    function ejecutarComandoPago(busqueda = '') {
      let deudasPendientes = [];
      transacciones.forEach((t, index) => {
        if (t.tipo === 'gasto' && !t.pagado) {
          if (busqueda === '' || t.desc.toLowerCase().includes(busqueda.toLowerCase())) {
            deudasPendientes.push({ index, desc: t.desc, monto: t.monto, fecha: new Date(t.fecha) });
          }
        }
      });

      const chatBox = document.getElementById('chat-box');
      const aiMsg = document.createElement('div');
      aiMsg.className = 'message ai';

      if (deudasPendientes.length === 0) {
        aiMsg.innerHTML = `<b>Luis:</b> No tienes cuotas o gastos pendientes por pagar${busqueda ? ` con el término <b>"${busqueda}"</b>` : ''}. ¡Al día! 🎉`;
      } else {
        let htmlDeudas = `<b>Luis:</b> Cuotas y gastos pendientes por tildar:`;
        htmlDeudas += `<div class="chat-debt-list">`;
        deudasPendientes.forEach(d => {
          const fechaFmt = d.fecha.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' });
          htmlDeudas += `
            <div class="chat-debt-item">
              <div>
                <div><b>${d.desc}</b></div>
                <div style="font-size:0.68rem; color:var(--text-muted);">$${d.monto.toFixed(2)} — ${fechaFmt}</div>
              </div>
              <button class="btn-action btn-status-pending" onclick="pagarDesdeChat(${d.index}, this)">Pagar</button>
            </div>
          `;
        });
        htmlDeudas += `</div>`;
        aiMsg.innerHTML = htmlDeudas;
      }

      chatBox.appendChild(aiMsg);
      chatBox.scrollTop = chatBox.scrollHeight;
    }

    function toggleSeleccionarTodos(masterCheckbox) {
      const checkboxes = document.querySelectorAll('.row-checkbox');
      checkboxes.forEach(cb => cb.checked = masterCheckbox.checked);
    }

    function eliminarSeleccionados() {
      const checkboxes = document.querySelectorAll('.row-checkbox:checked');
      if (checkboxes.length === 0) {
        alert('Selecciona al menos un registro.');
        return;
      }

      if (confirm(`¿Eliminar los ${checkboxes.length} registros seleccionados?`)) {
        const indicesAEliminar = Array.from(checkboxes).map(cb => parseInt(cb.value));
        transacciones = transacciones.filter((_, index) => !indicesAEliminar.includes(index));
        
        localStorage.setItem('transacciones', JSON.stringify(transacciones));
        actualizarMetricas();
        renderizarResumen();
        document.getElementById('select-all').checked = false;
      }
    }

    function eliminarTodos() {
      if (transacciones.length === 0) return;

      if (confirm('⚠️ ¿Deseas borrar TODOS tus registros?')) {
        transacciones = [];
        localStorage.setItem('transacciones', JSON.stringify(transacciones));
        actualizarMetricas();
        renderizarResumen();
        document.getElementById('select-all').checked = false;
      }
    }

    function eliminarRegistro(index) {
      if (confirm('¿Borrar este registro?')) {
        transacciones.splice(index, 1);
        localStorage.setItem('transacciones', JSON.stringify(transacciones));
        actualizarMetricas();
        renderizarResumen();
      }
    }

    function abrirModalEditar(index) {
      const registro = transacciones[index];
      document.getElementById('edit-index').value = index;
      document.getElementById('edit-tipo').value = registro.tipo;
      document.getElementById('edit-desc').value = registro.desc;
      document.getElementById('edit-monto').value = registro.monto;
      document.getElementById('edit-pagado').checked = registro.pagado || false;
      
      document.getElementById('edit-modal').classList.remove('hidden');
    }

    function cerrarModalEditar() {
      document.getElementById('edit-modal').classList.add('hidden');
    }

    function guardarEdicion() {
      const index = document.getElementById('edit-index').value;
      const nuevoTipo = document.getElementById('edit-tipo').value;
      const nuevaDesc = document.getElementById('edit-desc').value.trim();
      const nuevoMonto = parseFloat(document.getElementById('edit-monto').value);
      const nuevoPagado = document.getElementById('edit-pagado').checked;

      if (!nuevaDesc || isNaN(nuevoMonto) || nuevoMonto <= 0) {
        alert('Por favor completa los campos requeridos.');
        return;
      }

      transacciones[index].tipo = nuevoTipo;
      transacciones[index].desc = nuevaDesc;
      transacciones[index].monto = nuevoMonto;
      transacciones[index].pagado = nuevoPagado;

      localStorage.setItem('transacciones', JSON.stringify(transacciones));
      actualizarMetricas();
      renderizarResumen();
      cerrarModalEditar();
    }

    function procesarComandoIA(texto) {
      const lower = texto.toLowerCase().trim();

      if (lower.includes('ingreso')) {
        abrirModalRegistro('ingreso');
        return { exito: true, mensaje: '<b>Luis:</b> Formulario de <b>ingreso</b> abierto.' };
      }

      if (lower.includes('financiado') || lower.includes('cuota') && !lower.includes('pagar') || lower.includes('cashea') || lower.includes('crediterotal')) {
        abrirModalRegistro('financiado');
        return { exito: true, mensaje: '<b>Luis:</b> Formulario de <b>compra financiada</b> abierto.' };
      }

      if (lower.includes('gasto') || lower.includes('compra')) {
        abrirModalRegistro('gasto');
        return { exito: true, mensaje: '<b>Luis:</b> Formulario de <b>gasto</b> abierto.' };
      }

      if (lower.startsWith('pagar') || lower.includes('pagar cuota') || lower.includes('pagar gasto')) {
        const busqueda = lower.replace(/pagar\s*(?:cuota|gasto)?/i, '').trim();
        ejecutarComandoPago(busqueda);
        return { exito: true, manejadoExternamente: true };
      }

      return { exito: false };
    }

    function enviarConsulta() {
      const input = document.getElementById('user-input');
      const chatBox = document.getElementById('chat-box');
      const consulta = input.value.trim();

      if (consulta === '') return;

      const userMsg = document.createElement('div');
      userMsg.className = 'message user';
      userMsg.textContent = consulta;
      chatBox.appendChild(userMsg);

      input.value = '';
      chatBox.scrollTop = chatBox.scrollHeight;

      setTimeout(() => {
        const resultadoIA = procesarComandoIA(consulta);

        if (!resultadoIA.manejadoExternamente) {
          const aiMsg = document.createElement('div');
          aiMsg.className = 'message ai';

          if (resultadoIA.exito) {
            aiMsg.innerHTML = resultadoIA.mensaje;
          } else if (consulta.toLowerCase().includes('resumen')) {
            abrirModalResumen();
            aiMsg.innerHTML = `<b>Luis:</b> Resumen abierto.`;
          } else {
            aiMsg.innerHTML = `<b>Luis:</b> Escribe o dicta <b>"pagar cuota"</b>, <b>"gasto"</b>, o <b>"ingreso"</b>.`;
          }

          chatBox.appendChild(aiMsg);
          chatBox.scrollTop = chatBox.scrollHeight;
        }
      }, 300);
    }

    function actualizarMetricas() {
      const mesFiltro = document.getElementById('filter-month').value;
      
      let ingresos = 0;
      let gastosTotales = 0;
      let gastosPagados = 0;
      let gastosPendientes = 0;

      let deudasPendientesList = [];
      const hoy = new Date();
      hoy.setHours(0,0,0,0);

      const registrosFiltrados = transacciones.filter(t => {
        if (!mesFiltro) return true;
        const fechaTransaccion = new Date(t.fecha).toISOString().slice(0, 7);
        return fechaTransaccion === mesFiltro;
      });

      registrosFiltrados.forEach(t => {
        if (t.tipo === 'ingreso') {
          ingresos += t.monto;
        } else {
          gastosTotales += t.monto;
          if (t.pagado) {
            gastosPagados += t.monto;
          } else {
            gastosPendientes += t.monto;
            deudasPendientesList.push({
              desc: t.desc,
              monto: t.monto,
              fecha: new Date(t.fecha)
            });
          }
        }
      });

      deudasPendientesList.sort((a, b) => a.fecha - b.fecha);

      const banner = document.getElementById('notification-banner');
      banner.innerHTML = '';
      
      const deudasVencidas = deudasPendientesList.filter(d => {
        const f = new Date(d.fecha);
        f.setHours(0,0,0,0);
        return f <= hoy;
      });

      if (deudasVencidas.length > 0) {
        const totalVencido = deudasVencidas.reduce((acc, curr) => acc + curr.monto, 0);
        banner.innerHTML = `
          <div class="notification-alert urgent">
            <span>🚨 <b>${deudasVencidas.length} vencido(s)</b> ($${totalVencido.toFixed(2)})</span>
            <button class="option-btn" style="border-color:#fca5a5; color:#fca5a5; background:rgba(0,0,0,0.2);" onclick="ejecutarComandoPago('')">Pagar</button>
          </div>
        `;
      } else if (deudasPendientesList.length > 0) {
        banner.innerHTML = `
          <div class="notification-alert">
            <span>🔔 <b>${deudasPendientesList.length}</b> pendientes ($${gastosPendientes.toFixed(2)})</span>
            <button class="option-btn" style="border-color:#f59e0b; color:#f59e0b; background:rgba(0,0,0,0.2);" onclick="ejecutarComandoPago('')">Pagar</button>
          </div>
        `;
      }

      const dineroDisponible = ingresos - gastosTotales;
      
      const titleElem = document.getElementById('title-balance');
      titleElem.textContent = mesFiltro ? `Disp. (${mesFiltro.split('-')[1]})` : 'Disponible';

      const elemBalance = document.getElementById('metric-balance');
      elemBalance.textContent = `$${dineroDisponible.toFixed(2)}`;
      
      if (dineroDisponible < 0) {
        elemBalance.style.color = '#ef4444';
      } else {
        elemBalance.style.color = '#22c55e';
      }

      document.getElementById('metric-deuda').textContent = `$${gastosPendientes.toFixed(2)}`;
      document.getElementById('metric-pagado').textContent = `$${gastosPagados.toFixed(2)}`;
      document.getElementById('metric-gasto').textContent = `$${gastosTotales.toFixed(2)}`;
    }

    function handleKeyPress(e) {
      if (e.key === 'Enter') enviarConsulta();
    }