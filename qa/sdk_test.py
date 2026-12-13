"""Run the official MCP Python SDK against two disposable test installations."""
import asyncio
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
from tempfile import TemporaryDirectory
import time
from importlib.metadata import version

import httpx
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client
from mcp.client.streamable_http import streamable_http_client

ROOT = Path(__file__).resolve().parents[1]
NODE = shutil.which("node")
EXPECTED = {
    "create_partner_wish", "hide_partner_wish", "reveal_partner_wish",
    "seal_partner_note", "list_partner_surprises", "append_partner_postscript",
    "list_wishes", "read_wish"
}

async def exercise(streams, web):
    async with ClientSession(*streams[:2]) as session:
        hello = await session.initialize()
        assert hello.serverInfo.name == 'later-us'
        assert not (await session.list_tools()).tools
        def grant(mode):
            web.post('/access', json=mode).raise_for_status()
        grant('write')
        assert {t.name for t in (await session.list_tools()).tools} == EXPECTED
        async def call(name, fail=False, **args):
            r = await session.call_tool(name, args)
            assert r.isError == fail, name
            return json.loads(r.content[0].text) if not fail else None
        prefs = web.get('/preferences').json()
        web.post('/preferences', json={**prefs, 'one':'River', 'two':'星光'}).raise_for_status()
        wish = await call('create_partner_wish', title='一起听一场雨')
        assert wish['author'] == '星光'
        card = wish['id']
        assert (await call('list_wishes'))['wishes'][0]['id'] == card
        def step(action, rev, body=''):
            return web.post('/api', json=dict(id=card, actor=0, action=action,
                                              rev=rev, body=body)).raise_for_status().json()
        step('start',1)
        step('done',2)
        step('note',3,'sealed-human')
        assert 'sealed-human' not in str(await call('read_wish',id=card))
        await call('seal_partner_note', id=card, body='sealed-partner')
        assert 'sealed-partner' not in web.get('/api').text
        step('open',5)
        await call('append_partner_postscript', id=card,body='after')
        opened = await call('read_wish',id=card)
        assert opened['notes'] == {'human':'sealed-human','partner':'sealed-partner'}
        assert opened['events'][-1]['body'] == 'after'
        secret = await call('hide_partner_wish', title='密封', reveal_at='manual')
        assert secret['id'] == (await call('list_partner_surprises'))[0]['id']
        await call('read_wish', fail=True, id=secret['id'])
        await call('reveal_partner_wish', id=secret['id'])
        assert (await call('read_wish', id=secret['id']))['title'] == '密封'
        grant('read')
        assert len((await session.list_tools()).tools) == 3
        await call('create_partner_wish', fail=True,title='forbidden')
        grant('off')
        await call('list_wishes',fail=True)
        return hello.protocolVersion

async def run(transport):
    with TemporaryDirectory(prefix='Later Us 测试 ') as home:
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port = sock.getsockname()[1]
        origin = f'http://127.0.0.1:{port}'
        env = dict(os.environ, LATER_HOME=home, LATER_PORT=str(port))
        proc = subprocess.Popen([NODE, 'server.cjs'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL)
        try:
            with httpx.Client(base_url=origin,headers={'Origin':origin},trust_env=False) as web:
                for _ in range(100):
                    if proc.poll() is not None:
                        raise RuntimeError('Service exited')
                    try:
                        if web.get('/session').status_code == 401:
                            break
                    except httpx.ConnectError:
                        pass
                    await asyncio.sleep(.05)
                else:
                    raise TimeoutError('Service did not start')
                web.post('/login',content=Path(home,'web.key').read_bytes()).raise_for_status()
                if transport=='stdio':
                    spec=web.get('/client-config').json()['mcpServers']['later-us']
                    async with stdio_client(StdioServerParameters(**spec)) as streams:
                        protocol=await exercise(streams,web)
                else:
                    headers={'Authorization':'Bearer '+Path(home,'mcp.key').read_text().strip()}
                    async with httpx.AsyncClient(headers=headers,trust_env=False) as client:
                        async with streamable_http_client(origin+'/mcp', http_client=client) as streams:
                            protocol=await exercise(streams,web)
                print('PASS',transport,'SDK',version('mcp'),'protocol',protocol,'8 tools')
        finally:
            proc.terminate()
            proc.wait(timeout=10)

if __name__=='__main__':
    if not NODE or not __debug__:
        raise SystemExit('Use Node 24 and Python without -O')
    for name in ('stdio','http'):
        asyncio.run(asyncio.wait_for(run(name),timeout=45))
