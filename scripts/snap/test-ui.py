"""Exercise the installed strict snap through real AT-SPI accessibility actions."""
from pathlib import Path
import json, os, signal, subprocess, sys, time, urllib.request
import pyatspi

arch = sys.argv[1]
result = {'architecture':arch, 'version':'2.2.3', 'installed':True,
          'testSource':os.environ.get('GITHUB_SHA'), 'testRun':os.environ.get('GITHUB_RUN_ID'),
          'strictEnforcementVerified':False, 'nativeAuthentication':'not implemented in existing Linux app',
          'interactiveWebsiteSignIn':'not tested; requires an authorized interactive account',
          'actualUiTests':[], 'passed':False, 'publicRelease':False}
out = Path('snap-output') / f'runtime-{arch}.json'
process = None
def start():
    return subprocess.Popen(['snap','run','farad-ai'], stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL, start_new_session=True)
def stop():
    global process
    if process is not None and process.poll() is None:
        os.killpg(process.pid, signal.SIGTERM)
        try:
            process.wait(timeout=10)
        except subprocess.TimeoutExpired:
            os.killpg(process.pid, signal.SIGKILL)
            process.wait(timeout=5)
    process = None
def nodes():
    found = []
    def visit(node, depth=0):
        if depth > 22 or len(found) > 4000:
            return
        try:
            found.append(node)
            for child in node:
                visit(child, depth+1)
        except Exception:
            pass
    visit(pyatspi.Registry.getDesktop(0))
    return found
def content():
    values=[]
    for node in nodes():
        try:
            if node.name:
                values.append(node.name)
            try:
                values.append(node.queryText().getText(0,-1))
            except Exception:
                pass
        except Exception:
            pass
    return '\n'.join(values)
def wait_for(text, seconds=25):
    until=time.monotonic()+seconds
    while time.monotonic() < until:
        if process is not None and process.poll() is not None:
            raise AssertionError('Installed confined application exited unexpectedly')
        if text in content():
            return
        time.sleep(0.4)
    raise AssertionError('Actual accessible UI did not show: '+text)
def focus_by_keyboard(name=None, editable=False):
    # Do not call Flutter's AT-SPI getExtents/SetText/DoAction methods. Drive
    # the real keyboard and inspect the resulting actual focus instead.
    ids=subprocess.check_output(['xdotool','search','--onlyvisible','--pid',str(process.pid)],text=True).split()
    assert len(ids)==1, 'Expected exactly one visible window for the actual app process'
    subprocess.run(['xdotool','windowfocus','--sync',ids[0]],check=True)
    observed=[]
    for _ in range(35):
        for node in nodes():
            try:
                state=node.getState()
                if state.contains(pyatspi.STATE_FOCUSED):
                    observed.append(node.name or '')
                    if (editable and state.contains(pyatspi.STATE_EDITABLE)) or (name is not None and node.name==name):
                        return
            except (NotImplementedError, AttributeError):
                pass
        subprocess.run(['xdotool','key','--clearmodifiers','Tab'],check=True)
        time.sleep(0.15)
    result['observedKeyboardFocus']=observed[-40:]
    raise AssertionError('Actual keyboard could not focus '+(name or 'the editable field'))
def press(name):
    focus_by_keyboard(name=name)
    subprocess.run(['xdotool','key','--clearmodifiers','space'],check=True)
    time.sleep(0.15)
def enter(text):
    focus_by_keyboard(editable=True)
    subprocess.run(['xdotool','key','--clearmodifiers','ctrl+a'],check=True)
    subprocess.run(['xdotool','type','--clearmodifiers','--delay','10',text],check=True)
    result['actualKeyboardInputSent']=True
try:
    confinement=subprocess.check_output(['snap','debug','confinement'], text=True).strip()
    assert confinement == 'strict', f'System confinement is {confinement}'
    subprocess.run(['gsettings','set','org.gnome.desktop.interface','toolkit-accessibility','true'], check=True)
    os.environ['GTK_MODULES']='gail:atk-bridge'
    os.environ['NO_AT_BRIDGE']='0'
    # Observe the actual child from the unconfined test parent. The snap is
    # deliberately not granted proc/process-observe access just for a test.
    process=start()
    label=''
    for _ in range(80):
        if process.poll() is not None:
            raise AssertionError('Installed application exited before enforcement could be checked')
        try:
            label=Path(f'/proc/{process.pid}/attr/current').read_text().strip()
        except (PermissionError, FileNotFoundError):
            pass
        if 'snap.farad-ai.farad-ai' in label and '(enforce)' in label:
            break
        time.sleep(0.1)
    assert 'snap.farad-ai.farad-ai' in label and '(enforce)' in label, label
    result['apparmorProfile']=label
    result['strictEnforcementVerified']=True
    probe=Path.home()/'farad-snap-dummy-private-test.txt'
    if probe.exists():
        raise AssertionError('Refusing to overwrite a pre-existing test path')
    try:
        probe.write_text('Synthetic confinement test only. Not customer data.')
        denied=subprocess.run(['snap','run','--shell','farad-ai','-c', 'cat '+str(probe)],
                              capture_output=True, text=True)
        assert denied.returncode != 0 and 'Permission denied' in denied.stderr
        result['privateHomeReadDenied']=True
    finally:
        if probe.exists():
            probe.unlink()
    wait_for('Start with a few words.')
    wait_for('Appearance')
    result['actualUiTests'].append('strict installed launch and readable controls')
    enter('A truck from Meiran market to Lekki market tomorrow')
    press('Add to plan')
    wait_for('From: Meiran market')
    wait_for('To: Lekki market')
    wait_for('This is a planning note.')
    result['actualUiTests'].append('typed public-place request interpreted; honest service limitations visible')
    press('Save on device')
    wait_for('Save on this device?')
    press('Continue')
    wait_for('Saved on this device. Nothing has been booked.')
    result['actualUiTests'].append('explicit save confirmation and actual confined preference write')
    stop()
    process=start()
    wait_for('Meiran market to Lekki market')
    result['actualUiTests'].append('actual restart preserved local plan')
    press('Clear local plans')
    wait_for('Clear saved plans?')
    press('Continue')
    wait_for('Saved local plans cleared.')
    wait_for('No local plans saved.')
    result['actualUiTests'].append('confirmed local plan deletion without cloud-account changes')
    wait_for('Open the Farad website')
    result['websiteAccountEntryVisible']=True
    request=urllib.request.Request('https://farad.praetechnologies.online/release.json',
                                  headers={'User-Agent':'Farad-Snap-ReadOnly-Check/2.2.3'})
    with urllib.request.urlopen(request, timeout=25) as response:
        assert response.status == 200
        result['actualWebsiteHttpsAvailable']=True
    result['passed']=True
except Exception as error:
    result['failure']=str(error)[:500]
    result['syntheticUiTextAtFailure']=content()[:12000]
    raise
finally:
    subprocess.run(['scrot','snap-output/runtime-'+arch+'.png'],check=False)
    stop()
    out.write_text(json.dumps(result,indent=2))
    print(json.dumps(result))
